from typing import Optional

from fastapi import Depends, HTTPException, Request, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import get_settings
from app.core.security import decode_access_token, verify_csrf_token
from app.db.mongodb import get_db, parse_object_id


SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def verify_csrf(request: Request) -> None:
    """Enforce double-submit CSRF protection on cookie-authenticated state-changing routes."""
    if request.method in SAFE_METHODS:
        return
    settings = get_settings()
    session_cookie = request.cookies.get(settings.ACCESS_COOKIE_NAME)
    if not session_cookie:
        return
    csrf_cookie = request.cookies.get(settings.CSRF_COOKIE_NAME)
    csrf_header = request.headers.get("X-CSRF-Token")
    if not csrf_cookie or not csrf_header or csrf_cookie != csrf_header or not verify_csrf_token(csrf_header):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF validation failed. Please refresh the page and try again.",
        )


async def get_optional_user(
    request: Request,
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> Optional[dict]:
    settings = get_settings()
    token = request.cookies.get(settings.ACCESS_COOKIE_NAME)
    if not token:
        return None
    payload = decode_access_token(token)
    if not payload:
        return None
    user_id = payload.get("sub")
    if not user_id:
        return None
    try:
        oid = parse_object_id(user_id, "user_id")
    except HTTPException:
        return None
    user = await db.users.find_one({"_id": oid}, {"password_hash": 0})
    if not user or not user.get("is_active", True):
        return None
    return user


async def get_current_user(
    request: Request,
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> dict:
    settings = get_settings()
    token = request.cookies.get(settings.ACCESS_COOKIE_NAME)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in to continue.",
        )
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your session has expired or is invalid. Please log in again.",
        )
    user_id = payload.get("sub")
    oid = parse_object_id(user_id, "user_id")
    user = await db.users.find_one({"_id": oid}, {"password_hash": 0})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
        )
    if not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Contact support.",
        )
    return user


async def require_admin(
    current_user: dict = Depends(get_current_user),
) -> dict:
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges are required for this action.",
        )
    return current_user
