"""Kimlik doğrulama iş kuralları."""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass, field

from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AuthError, ConflictError
from app.core.security import hash_password, needs_rehash, verify_password
from app.models.user import GUEST_USERNAME, ROLE_ADMIN, ROLE_GUEST, User

logger = logging.getLogger("leocontrol.auth")

# Aynı anda iki kurulum / iki silme yarışını engelleyen PostgreSQL advisory lock anahtarı.
ADMIN_GUARD_LOCK_KEY = 7_314_002

# Basit kaba kuvvet yavaşlatıcı (bellek içi, süreç başına).
_MAX_ATTEMPTS = 5
_WINDOW_SECONDS = 60
_FAILURES: dict[str, list[float]] = {}


@dataclass
class LoginAccountInfo:
    id: int | None
    username: str
    display_name: str
    role: str
    requires_password: bool


@dataclass
class _AttemptTracker:
    key: str
    failures: list[float] = field(default_factory=list)


def normalize_username(value: str) -> str:
    return value.strip().lower()


def _attempt_key(username: str) -> str:
    return normalize_username(username)


def _is_throttled(username: str) -> bool:
    now = time.monotonic()
    entries = [t for t in _FAILURES.get(_attempt_key(username), []) if now - t < _WINDOW_SECONDS]
    _FAILURES[_attempt_key(username)] = entries
    return len(entries) >= _MAX_ATTEMPTS


def _register_failure(username: str) -> None:
    _FAILURES.setdefault(_attempt_key(username), []).append(time.monotonic())


def _clear_failures(username: str) -> None:
    _FAILURES.pop(_attempt_key(username), None)


def acquire_admin_guard(db: Session) -> None:
    """Transaction bitene kadar yönetici işlemlerini sıraya sokar."""
    db.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": ADMIN_GUARD_LOCK_KEY})


def count_active_admins(db: Session) -> int:
    stmt = select(func.count()).select_from(User).where(
        User.role == ROLE_ADMIN, User.is_active.is_(True)
    )
    return int(db.execute(stmt).scalar_one())


def needs_setup(db: Session) -> bool:
    return count_active_admins(db) == 0


def get_guest_user(db: Session) -> User | None:
    return db.execute(
        select(User).where(User.role == ROLE_GUEST, User.is_active.is_(True)).limit(1)
    ).scalar_one_or_none()


def ensure_guest_user(db: Session) -> User:
    """İlk migration oluşturur; yine de yoksa (silinmişse) yeniden kurar."""
    guest = get_guest_user(db)
    if guest is not None:
        return guest
    guest = User(username=GUEST_USERNAME, password_hash=None, role=ROLE_GUEST, is_active=True)
    db.add(guest)
    db.commit()
    db.refresh(guest)
    return guest


def setup_first_admin(db: Session, username: str, password: str) -> User:
    acquire_admin_guard(db)
    if not needs_setup(db):
        raise ConflictError(
            "Sistemde zaten bir yönetici var. Kurulum tamamlanmış.",
            code="SETUP_COMPLETED",
        )
    normalized = normalize_username(username)
    existing = db.execute(select(User).where(User.username == normalized)).scalar_one_or_none()
    if existing is not None:
        raise ConflictError("Bu kullanıcı adı zaten kullanılıyor.", code="USERNAME_EXISTS")

    admin = User(
        username=normalized,
        password_hash=hash_password(password),
        role=ROLE_ADMIN,
        is_active=True,
    )
    db.add(admin)
    try:
        db.commit()
    except IntegrityError as exc:  # pragma: no cover - yarış durumu
        db.rollback()
        raise ConflictError("Kullanıcı adı zaten kullanılıyor.", code="USERNAME_EXISTS") from exc
    db.refresh(admin)
    logger.info("İlk yönetici oluşturuldu: %s", admin.username)
    ensure_guest_user(db)
    return admin


def authenticate_admin(db: Session, username: str, password: str) -> User:
    """Yönetici girişi / onay doğrulaması. Hatalıysa AuthError."""
    if _is_throttled(username):
        raise AuthError(
            "Çok fazla hatalı deneme yapıldı. Lütfen bir dakika sonra tekrar deneyin.",
            code="TOO_MANY_ATTEMPTS",
            status_code=429,
        )

    normalized = normalize_username(username)
    user = db.execute(select(User).where(User.username == normalized)).scalar_one_or_none()

    if user is None or user.role != ROLE_ADMIN or not user.is_active:
        _register_failure(username)
        raise AuthError("Kullanıcı adı veya şifre hatalı.", code="INVALID_CREDENTIALS")

    if not verify_password(password, user.password_hash):
        _register_failure(username)
        raise AuthError("Kullanıcı adı veya şifre hatalı.", code="INVALID_CREDENTIALS")

    _clear_failures(username)

    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
        db.commit()

    return user


def guest_login(db: Session) -> User:
    return ensure_guest_user(db)


def display_name(user: User) -> str:
    return user.username


def list_login_accounts(db: Session) -> list[LoginAccountInfo]:
    """Giriş ekranı listesi: aktif yöneticiler + sabit misafir. Parola bilgisi sızdırılmaz."""
    admins = db.execute(
        select(User)
        .where(User.role == ROLE_ADMIN, User.is_active.is_(True))
        .order_by(User.username)
    ).scalars().all()

    accounts = [
        LoginAccountInfo(
            id=admin.id,
            username=admin.username,
            display_name=display_name(admin),
            role=ROLE_ADMIN,
            requires_password=True,
        )
        for admin in admins
    ]

    guest = get_guest_user(db)
    accounts.append(
        LoginAccountInfo(
            id=guest.id if guest else None,
            username=guest.username if guest else GUEST_USERNAME,
            display_name="Misafir",
            role=ROLE_GUEST,
            requires_password=False,
        )
    )
    return accounts
