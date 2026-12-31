import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import jwt
from fastapi import Response
from pwdlib import PasswordHash

from app.core.config import get_settings

password_hasher = PasswordHash.recommended()


def hash_password(plain_password: str) -> str:
    return password_hasher.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return password_hasher.verify(plain_password, hashed_password)
    except Exception:
        return False


def create_access_token(
    subject: str,
    role: str,
    email: str,
    extra_claims: Optional[Dict[str, Any]] = None,
    expires_delta: Optional[timedelta] = None,
) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.JWT_EXPIRE_MINUTES))
    payload: Dict[str, Any] = {
        "sub": subject,
        "role": role,
        "email": email,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "jti": secrets.token_urlsafe(12),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["exp", "sub", "role"]},
        )
        return payload
    except jwt.PyJWTError:
        return None


def generate_csrf_token() -> str:
    settings = get_settings()
    nonce = secrets.token_urlsafe(24)
    sig = hmac.new(
        settings.CSRF_SECRET_KEY.encode("utf-8"),
        nonce.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:24]
    return f"{nonce}.{sig}"


def verify_csrf_token(token: str) -> bool:
    if not token or "." not in token:
        return False
    settings = get_settings()
    parts = token.split(".", 1)
    if len(parts) != 2:
        return False
    nonce, sig = parts
    expected = hmac.new(
        settings.CSRF_SECRET_KEY.encode("utf-8"),
        nonce.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:24]
    return hmac.compare_digest(sig, expected)


def set_auth_cookies(response: Response, access_token: str) -> str:
    settings = get_settings()
    max_age = settings.JWT_EXPIRE_MINUTES * 60
    csrf_token = generate_csrf_token()
    cookie_kwargs: Dict[str, Any] = {
        "max_age": max_age,
        "path": "/",
        "secure": settings.COOKIE_SECURE or settings.is_production,
        "samesite": settings.COOKIE_SAMESITE,
    }
    if settings.COOKIE_DOMAIN:
        cookie_kwargs["domain"] = settings.COOKIE_DOMAIN

    response.set_cookie(
        key=settings.ACCESS_COOKIE_NAME,
        value=access_token,
        httponly=True,
        **cookie_kwargs,
    )
    # Double-submit CSRF cookie readable by the frontend to echo in X-CSRF-Token header
    response.set_cookie(
        key=settings.CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        **cookie_kwargs,
    )
    return csrf_token


def clear_auth_cookies(response: Response) -> None:
    settings = get_settings()
    kwargs: Dict[str, Any] = {"path": "/"}
    if settings.COOKIE_DOMAIN:
        kwargs["domain"] = settings.COOKIE_DOMAIN
    response.delete_cookie(key=settings.ACCESS_COOKIE_NAME, **kwargs)
    response.delete_cookie(key=settings.CSRF_COOKIE_NAME, **kwargs)


def generate_reset_token() -> str:
    return secrets.token_urlsafe(32)


def hash_reset_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
