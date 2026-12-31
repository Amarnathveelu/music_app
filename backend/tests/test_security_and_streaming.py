import pytest
from fastapi import HTTPException

from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_csrf_token,
    hash_password,
    verify_csrf_token,
    verify_password,
)
from app.services.gdrive import parse_byte_range


def test_password_hashing_and_verification():
    hashed = hash_password("StrongPass123")
    assert hashed != "StrongPass123"
    assert verify_password("StrongPass123", hashed) is True
    assert verify_password("WrongPass123", hashed) is False


def test_jwt_create_and_decode():
    token = create_access_token(subject="507f1f77bcf86cd799439011", role="user", email="a@b.com")
    payload = decode_access_token(token)
    assert payload is not None
    assert payload["sub"] == "507f1f77bcf86cd799439011"
    assert payload["role"] == "user"
    assert payload["email"] == "a@b.com"
    assert decode_access_token("invalid.jwt.token") is None


def test_csrf_token_roundtrip():
    token = generate_csrf_token()
    assert verify_csrf_token(token) is True
    assert verify_csrf_token(token + "tamper") is False
    assert verify_csrf_token("") is False


def test_parse_byte_range_valid_cases():
    assert parse_byte_range(None, 1000) is None
    assert parse_byte_range("bytes=0-99", 1000) == (0, 99)
    assert parse_byte_range("bytes=500-", 1000) == (500, 999)
    assert parse_byte_range("bytes=-200", 1000) == (800, 999)
    assert parse_byte_range("bytes=0-5000", 1000) == (0, 999)


def test_parse_byte_range_unsatisfiable_raises_416():
    with pytest.raises(HTTPException) as exc1:
        parse_byte_range("bytes=1000-1200", 1000)
    assert exc1.value.status_code == 416

    with pytest.raises(HTTPException) as exc2:
        parse_byte_range("bytes=500-100", 1000)
    assert exc2.value.status_code == 416

    with pytest.raises(HTTPException) as exc3:
        parse_byte_range("invalid-header", 1000)
    assert exc3.value.status_code == 416
