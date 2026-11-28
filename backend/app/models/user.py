"""Kullanıcı modeli (yönetici ve misafir)."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base

ROLE_ADMIN = "admin"
ROLE_GUEST = "guest"
GUEST_USERNAME = "misafir"

_ROLE_CHECK = "role IN ('admin','guest')"
# Yönetici parolası zorunlu; misafir (şifresiz giriş) parolasız olmalı.
_PASSWORD_CHECK = (
    "(role = 'admin' AND password_hash IS NOT NULL) "
    "OR (role = 'guest' AND password_hash IS NULL)"
)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(_ROLE_CHECK, name="ck_users_role"),
        CheckConstraint(_PASSWORD_CHECK, name="ck_users_password_by_role"),
        CheckConstraint("btrim(username) <> ''", name="ck_users_username_not_blank"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    # Servis katmanı yazarken küçük harfe çevirir; UNIQUE bu yüzden büyük/küçük harf duyarsızdır.
    username: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default="true", default=True
    )

    @property
    def is_admin(self) -> bool:
        return self.role == ROLE_ADMIN

    @property
    def is_guest(self) -> bool:
        return self.role == ROLE_GUEST

    def __repr__(self) -> str:  # pragma: no cover - hata ayıklama
        return f"<User {self.username} ({self.role})>"
