"""Kullanıcı / yönetici yönetimi şemaları."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.schemas.auth import _clean_password, _clean_username


class AdminCreateRequest(BaseModel):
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


class AdminListItem(BaseModel):
    id: int
    username: str
    display_name: str
    is_active: bool
    is_current: bool
    created_date: datetime
    can_delete: bool


class AdminListResponse(BaseModel):
    items: list[AdminListItem]
    active_count: int


class AdminCreatedResponse(BaseModel):
    id: int
    username: str
    display_name: str


class ApprovalLogItem(BaseModel):
    id: int
    action: str
    requested_username: str
    approved_by: str
    status: str
    created_date: datetime


class ApprovalLogResponse(BaseModel):
    items: list[ApprovalLogItem]
