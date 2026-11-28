"""Hareket kaydı iş kuralları."""

from __future__ import annotations

import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activity_log import ActivityLog
from app.models.user import User

logger = logging.getLogger("leocontrol.activity")

# Aynı kullanıcı aynı saniyede tekrar giriş yaparsa (örn. F5) kaydı şişirmemek için
# son kayıt ile aynıysa yeni satır yazılmaz.
_DEDUPE_SECONDS = 3


def log(
    db: Session,
    *,
    user: User | None,
    action: str,
    entity: str,
    entity_id: int | None = None,
    detail: str | None = None,
    commit: bool = True,
) -> ActivityLog | None:
    """Hareketi kaydeder. Hata olsa bile ana işlemi bozmaz."""
    try:
        if detail:
            detail = " ".join(detail.split())[:200]

        # Giriş kayıtlarında kısa süreli tekrarı engelle
        if action == "giris" and user is not None:
            last = db.execute(
                select(ActivityLog)
                .where(ActivityLog.user_id == user.id, ActivityLog.action == "giris")
                .order_by(ActivityLog.created_date.desc())
                .limit(1)
            ).scalar_one_or_none()
            if last is not None:
                from app.core.timezone import now_utc

                if (now_utc() - last.created_date).total_seconds() < _DEDUPE_SECONDS:
                    return last

        row = ActivityLog(
            user_id=user.id if user else None,
            username_snapshot=user.username if user else "bilinmeyen",
            action=action,
            entity=entity,
            entity_id=entity_id,
            detail=detail,
        )
        db.add(row)
        if commit:
            db.commit()
            db.refresh(row)
        else:
            db.flush()
        return row
    except Exception:  # pragma: no cover - log yazımı ana akışı bozmamalı
        logger.exception("Hareket kaydı yazılamadı: %s/%s", action, entity)
        if commit:
            db.rollback()
        return None


def list_activity(db: Session, limit: int = 15) -> list[ActivityLog]:
    return list(
        db.execute(
            select(ActivityLog)
            .order_by(ActivityLog.created_date.desc(), ActivityLog.id.desc())
            .limit(limit)
        ).scalars().all()
    )
