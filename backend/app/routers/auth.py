import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import get_settings
from app.core.deps import get_current_user, verify_csrf
from app.core.rate_limit import get_client_ip, rate_limiter
from app.core.security import (
    clear_auth_cookies,
    create_access_token,
    generate_reset_token,
    hash_password,
    hash_reset_token,
    set_auth_cookies,
    verify_password,
)
from app.db.mongodb import get_db, serialize_doc
from app.models.schemas import (
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _safe_user_dict(user: dict) -> dict:
    data = serialize_doc(user) or {}
    data.pop("password_hash", None)
    return data


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    settings = get_settings()
    rate_limiter.check(f"auth:{get_client_ip(request)}", settings.AUTH_RATE_LIMIT_PER_MINUTE)

    if payload.password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Passwords do not match.",
        )

    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    now = datetime.now(timezone.utc)
    # Public registration can NEVER assign admin privileges
    user_doc = {
        "full_name": payload.full_name,
        "email": email,
        "password_hash": hash_password(payload.password),
        "role": "user",
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }
    res = await db.users.insert_one(user_doc)
    user_doc["_id"] = res.inserted_id

    token = create_access_token(subject=str(res.inserted_id), role="user", email=email)
    csrf_token = set_auth_cookies(response, token)
    return {
        "message": "Account created successfully.",
        "user": _safe_user_dict(user_doc),
        "csrf_token": csrf_token,
    }


@router.post("/login")
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    settings = get_settings()
    rate_limiter.check(f"auth:{get_client_ip(request)}", settings.AUTH_RATE_LIMIT_PER_MINUTE)

    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Contact support.",
        )

    token = create_access_token(
        subject=str(user["_id"]),
        role=user.get("role", "user"),
        email=user["email"],
    )
    csrf_token = set_auth_cookies(response, token)
    return {
        "message": "Logged in successfully.",
        "user": _safe_user_dict(user),
        "csrf_token": csrf_token,
    }


@router.post("/logout", dependencies=[Depends(verify_csrf)])
async def logout(response: Response):
    clear_auth_cookies(response)
    return {"message": "Logged out successfully."}


@router.get("/me")
async def get_me(
    request: Request,
    current_user: dict = Depends(get_current_user),
):
    settings = get_settings()
    return {
        "user": _safe_user_dict(current_user),
        "csrf_token": request.cookies.get(settings.CSRF_COOKIE_NAME),
    }


@router.post("/forgot-password")
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    settings = get_settings()
    rate_limiter.check(f"forgot:{get_client_ip(request)}", 10)

    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    response_body = {
        "message": "If an account exists with that email, a password reset link has been sent."
    }

    if user and user.get("is_active", True):
        raw_token = generate_reset_token()
        token_hash = hash_reset_token(raw_token)
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
        await db.password_reset_tokens.insert_one({
            "user_id": user["_id"],
            "token_hash": token_hash,
            "expires_at": expires_at,
            "used": False,
            "created_at": datetime.now(timezone.utc),
        })
        reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={raw_token}"
        if not settings.is_production and not settings.SMTP_HOST:
            logger.info("[DEV] Password reset link for %s: %s", email, reset_url)
            response_body["dev_reset_token"] = raw_token
        else:
            # Hook for SMTP delivery in production
            logger.info("Password reset requested for %s (configure SMTP to deliver email)", email)

    return response_body


@router.post("/reset-password")
async def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    rate_limiter.check(f"reset:{get_client_ip(request)}", 10)

    if payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Passwords do not match.",
        )

    token_hash = hash_reset_token(payload.token)
    now = datetime.now(timezone.utc)
    record = await db.password_reset_tokens.find_one({
        "token_hash": token_hash,
        "used": False,
    })
    if not record or record.get("expires_at") < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token is invalid or has expired.",
        )

    await db.users.update_one(
        {"_id": record["user_id"]},
        {"$set": {"password_hash": hash_password(payload.new_password), "updated_at": now}},
    )
    await db.password_reset_tokens.update_one(
        {"_id": record["_id"]},
        {"$set": {"used": True, "used_at": now}},
    )
    return {"message": "Password has been reset successfully. You can now log in."}
