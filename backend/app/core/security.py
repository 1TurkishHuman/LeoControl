"""Parola hash'leme ve JWT üretimi/doğrulaması.

Parolalar Argon2id ile hash'lenir (argon2-cffi). Düz metin asla saklanmaz.
Oturum bilgisi imzalı JWT olarak HttpOnly cookie içinde taşınır.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Literal

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.core.config import settings

_hasher = PasswordHasher()

SESSION_TOKEN_TYPE = "session"
APPROVAL_TOKEN_TYPE = "admin_approval"


def hash_password(raw_password: str) -> str:
    return _hasher.hash(raw_password)


def verify_password(raw_password: str, stored_hash: str | None) -> bool:
    """Sabit zamanlı doğrulama. Hash yoksa (misafir hesabı) her zaman False."""
    if not stored_hash:
        return False
    try:
        return _hasher.verify(stored_hash, raw_password)
    except (VerificationError, InvalidHashError):
        return False


def needs_rehash(stored_hash: str | None) -> bool:
    if not stored_hash:
        return False
    try:
        return _hasher.check_needs_rehash(stored_hash)
    except InvalidHashError:
        return False


def _create_token(payload: dict[str, Any], minutes: int) -> str:
    now = datetime.now(timezone.utc)
    body = {
        **payload,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=minutes)).timestamp()),
    }
    return jwt.encode(body, settings.secret_key, algorithm="HS256")


def create_session_token(user_id: int, username: str, role: str) -> str:
    return _create_token(
        {"sub": str(user_id), "username": username, "role": role, "type": SESSION_TOKEN_TYPE},
        settings.access_token_expire_minutes,
    )


def create_approval_token(admin_id: int, username: str) -> str:
    return _create_token(
        {"sub": str(admin_id), "username": username, "type": APPROVAL_TOKEN_TYPE},
        settings.admin_approval_expire_minutes,
    )


def decode_token(token: str, expected_type: Literal["session", "admin_approval"]) -> dict[str, Any] | None:
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    if payload.get("type") != expected_type:
        return None
    return payload


def token_seconds_left(payload: dict[str, Any]) -> int:
    exp = int(payload.get("exp", 0))
    return max(0, exp - int(datetime.now(timezone.utc).timestamp()))
