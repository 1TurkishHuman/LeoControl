"""Kimlik doğrulama şemaları."""

from __future__ import annotations

import re

from pydantic import BaseModel, Field, field_validator

USERNAME_PATTERN = re.compile(r"^[a-zA-Z0-9._-]{3,64}$")


def _clean_username(value: str) -> str:
    value = value.strip()
    if not USERNAME_PATTERN.match(value):
        raise ValueError(
            "Kullanıcı adı 3-64 karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanılabilir."
        )
    return value


def _clean_password(value: str) -> str:
    if len(value) < 8:
        raise ValueError("Şifre en az 8 karakter olmalıdır.")
    if len(value) > 128:
        raise ValueError("Şifre en fazla 128 karakter olabilir.")
    return value


class LoginRequest(BaseModel):
    username: str
    password: str

    @field_validator("username")
    @classmethod
    def _username(cls, value: str) -> str:
        return value.strip()


class AdminVerifyRequest(BaseModel):
    username: str
    password: str

    @field_validator("username")
    @classmethod
    def _username(cls, value: str) -> str:
        return value.strip()


class SetupStatus(BaseModel):
    needs_setup: bool
    show_user_list: bool


class SetupRequest(BaseModel):
    username: str
    password: str

    @field_validator("username")
    @classmethod
    def _username(cls, value: str) -> str:
        return _clean_username(value)

    @field_validator("password")
    @classmethod
    def _password(cls, value: str) -> str:
        return _clean_password(value)


class SessionUser(BaseModel):
    id: int
    username: str
    role: str
    display_name: str


class SessionResponse(BaseModel):
    user: SessionUser


class ApprovalStatus(BaseModel):
    active: bool
    approved_by: str | None = None
    seconds_left: int = 0


class LoginAccount(BaseModel):
    """Giriş ekranındaki hesap kartı — parola veya başka hassas bilgi içermez."""

    id: int | None = None
    username: str
    display_name: str
    role: str
    requires_password: bool


class LoginAccountsResponse(BaseModel):
    accounts: list[LoginAccount]
    show_user_list: bool
