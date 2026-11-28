"""Yönetici ekleme / silme iş kuralları.

Kritik kural: sistemde her zaman en az bir aktif yönetici bulunur.
Silme fiziksel değildir (is_active=false) — geçmiş kayıtların "Author" bilgisi bozulmaz.
"""

from __future__ import annotations

import logging

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError, PermissionDeniedError
from app.core.security import hash_password
from app.models.admin_approval import (
    ACTION_CREATE,
    ACTION_DELETE,
    STATUS_APPROVED,
    STATUS_REJECTED,
    AdminApproval,
)
from app.models.production_item import ProductionItem
from app.models.user import ROLE_ADMIN, User
from app.services.auth_service import acquire_admin_guard, normalize_username
from app.services import activity_service

logger = logging.getLogger("leocontrol.users")


def _log_approval(
    db: Session,
    *,
    action: str,
    requested_username: str,
    approved_by: User,
    status: str,
    target_user_id: int | None = None,
) -> None:
    db.add(
        AdminApproval(
            action=action,
            requested_username=requested_username,
            target_user_id=target_user_id,
            approved_by_user_id=approved_by.id,
            status=status,
        )
    )


def list_admins(db: Session, current_user: User) -> tuple[list[User], int]:
    db.execute(select(func.count()).select_from(User))  # bağlantıyı tazele
    admins = db.execute(
        select(User).where(User.role == ROLE_ADMIN).order_by(User.is_active.desc(), User.username)
    ).scalars().all()
    active_count = sum(1 for admin in admins if admin.is_active)
    return list(admins), active_count


def can_delete(admin: User, current_user: User, active_count: int) -> bool:
    if not admin.is_active:
        return False
    if admin.id == current_user.id:
        return False
    if admin.role != ROLE_ADMIN:
        return False
    return active_count > 1


def create_admin(
    db: Session, *, username: str, password: str, approver: User, request_username: str
) -> User:
    normalized = normalize_username(username)

    acquire_admin_guard(db)

    existing = db.execute(select(User).where(User.username == normalized)).scalar_one_or_none()
    if existing is not None:
        _log_approval(
            db,
            action=ACTION_CREATE,
            requested_username=normalized,
            approved_by=approver,
            status=STATUS_REJECTED,
            target_user_id=existing.id,
        )
        db.commit()
        raise ConflictError("Bu kullanıcı adı zaten kullanılıyor.", code="USERNAME_EXISTS")

    admin = User(
        username=normalized,
        password_hash=hash_password(password),
        role=ROLE_ADMIN,
        is_active=True,
    )
    db.add(admin)
    _log_approval(
        db,
        action=ACTION_CREATE,
        requested_username=normalized,
        approved_by=approver,
        status=STATUS_APPROVED,
    )
    try:
        db.commit()
    except IntegrityError as exc:  # pragma: no cover - yarış durumu
        db.rollback()
        raise ConflictError("Bu kullanıcı adı zaten kullanılıyor.", code="USERNAME_EXISTS") from exc

    db.refresh(admin)
    logger.info("Yönetici eklendi: %s (onaylayan: %s)", admin.username, approver.username)
    activity_service.log(
        db, user=approver, action="ekleme", entity="yonetici", entity_id=admin.id,
        detail=f"Yönetici eklendi: {admin.username}",
    )
    return admin


def deactivate_admin(
    db: Session, *, target_id: int, approver: User, current_user: User, request_username: str
) -> User:
    acquire_admin_guard(db)

    target = db.get(User, target_id)
    if target is None:
        raise NotFoundError("Yönetici bulunamadı.", code="USER_NOT_FOUND")

    if target.role != ROLE_ADMIN:
        raise ConflictError("Bu kullanıcı yönetici değil.", code="NOT_AN_ADMIN")

    if target.id == current_user.id:
        raise ConflictError(
            "Kendi hesabınızı silemezsiniz. Başka bir yöneticiden işlem yapmasını isteyin.",
            code="SELF_DELETE",
        )

    if not target.is_active:
        raise ConflictError("Bu yönetici zaten devre dışı.", code="ALREADY_INACTIVE")

    active_count = int(
        db.execute(
            select(func.count()).select_from(User).where(
                User.role == ROLE_ADMIN, User.is_active.is_(True)
            )
        ).scalar_one()
    )
    if active_count <= 1:
        _log_approval(
            db,
            action=ACTION_DELETE,
            requested_username=target.username,
            approved_by=approver,
            status=STATUS_REJECTED,
            target_user_id=target.id,
        )
        db.commit()
        raise ConflictError(
            "Uygulamada en az bir yönetici bulunmalıdır. Son yönetici silinemez.",
            code="LAST_ADMIN",
        )

    target.is_active = False
    _log_approval(
        db,
        action=ACTION_DELETE,
        requested_username=target.username,
        approved_by=approver,
        status=STATUS_APPROVED,
        target_user_id=target.id,
    )
    db.commit()
    db.refresh(target)
    logger.info("Yönetici devre dışı: %s (onaylayan: %s)", target.username, approver.username)
    activity_service.log(
        db, user=approver, action="silme", entity="yonetici", entity_id=target.id,
        detail=f"Yönetici devre dışı: {target.username}",
    )
    return target


def list_approval_log(db: Session, limit: int = 50) -> list[AdminApproval]:
    return list(
        db.execute(
            select(AdminApproval).order_by(AdminApproval.created_date.desc()).limit(limit)
        ).scalars().all()
    )


def production_counts_by_user(db: Session, user_id: int) -> int:
    """Bir kullanıcının oluşturduğu üretim kaydı sayısı (silme kararı için bilgi)."""
    return int(
        db.execute(
            select(func.count()).select_from(ProductionItem).where(
                ProductionItem.created_by_user_id == user_id
            )
        ).scalar_one()
    )


def guard_not_last_admin(active_count: int) -> None:
    if active_count <= 0:  # pragma: no cover - savunma
        raise PermissionDeniedError("Sistemde aktif yönetici yok.", code="NO_ADMIN")
