"""Üretim kaydı iş kuralları — tek yerde tutulur, route'lar sadece çağırır."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, lazyload

from app.core.errors import ConflictError, NotFoundError
from app.core.timezone import day_bounds_utc
from app.models.production_history import (
    CHANGE_COMPLETED,
    CHANGE_CREATED,
    CHANGE_DELETED,
    CHANGE_REOPENED,
    CHANGE_UPDATED,
    ProductionHistory,
)
from app.models.production_item import STATUS_COMPLETED, STATUS_PENDING, ProductionItem
from app.models.user import User
from app.schemas.production import ProductionCreate, ProductionUpdate, serialize_item
from app.services import activity_service

logger = logging.getLogger("leocontrol.production")


def _add_history(
    db: Session,
    item: ProductionItem,
    actor: User,
    change_type: str,
    previous: dict[str, Any] | None,
    new: dict[str, Any] | None,
) -> None:
    db.add(
        ProductionHistory(
            production_item_id=item.id,
            model_name_snapshot=item.model_name,
            changed_by_user_id=actor.id,
            change_type=change_type,
            previous_data=previous,
            new_data=new,
        )
    )


def _locked_item(db: Session, item_id: int) -> ProductionItem:
    """Eşzamanlı iki istemcinin aynı kaydı aynı anda değiştirmesini engeller."""
    stmt = (
        select(ProductionItem)
        .where(ProductionItem.id == item_id)
        .options(
            lazyload(ProductionItem.created_by),
            lazyload(ProductionItem.updated_by),
        )
        .with_for_update()
    )
    item = db.execute(stmt).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Üretim kaydı bulunamadı.", code="ITEM_NOT_FOUND")
    return item


def get_item(db: Session, item_id: int) -> ProductionItem:
    item = db.get(ProductionItem, item_id)
    if item is None:
        raise NotFoundError("Üretim kaydı bulunamadı.", code="ITEM_NOT_FOUND")
    return item


def list_items(
    db: Session,
    *,
    status: str | None = None,
    query: str | None = None,
    day: Any = None,
    limit: int = 200,
    offset: int = 0,
) -> tuple[list[ProductionItem], int]:
    conditions = []
    if status in (STATUS_PENDING, STATUS_COMPLETED):
        conditions.append(ProductionItem.status == status)

    if query:
        needle = f"%{query.strip().lower()}%"
        conditions.append(func.lower(ProductionItem.model_name).like(needle))

    if day is not None:
        start, end = day_bounds_utc(day)
        conditions.append(
            or_(
                (ProductionItem.completed_date >= start) & (ProductionItem.completed_date < end),
                (ProductionItem.completed_date.is_(None))
                & (ProductionItem.created_date >= start)
                & (ProductionItem.created_date < end),
            )
        )

    base = select(ProductionItem)
    if conditions:
        base = base.where(*conditions)

    total = int(
        db.execute(select(func.count()).select_from(base.subquery())).scalar_one()
    )
    items = list(
        db.execute(
            base.order_by(ProductionItem.created_date.desc(), ProductionItem.id.desc())
            .limit(limit)
            .offset(offset)
        ).scalars().all()
    )
    return items, total


def create_item(db: Session, payload: ProductionCreate, actor: User) -> ProductionItem:
    now = datetime.now(timezone.utc)
    item = ProductionItem(
        model_name=payload.model_name,
        quantity=payload.quantity,
        second_quality_count=payload.second_quality_count,
        status=STATUS_PENDING,
        created_by_user_id=actor.id,
        created_date=now,
        completed_date=None,
    )
    db.add(item)
    db.flush()
    _add_history(db, item, actor, CHANGE_CREATED, None, serialize_item(item))
    db.commit()
    db.refresh(item)
    logger.info("Üretim kaydı oluşturuldu: #%s %s (%s)", item.id, item.model_name, actor.username)
    activity_service.log(
        db,
        user=actor,
        action="ekleme",
        entity="uretim",
        entity_id=item.id,
        detail=f"{item.model_name} · {item.quantity} adet",
    )

    # Yeni kayıt "yapılacak" olarak açılır; istek "bitmis" dediyse hemen tamamlanır.
    if payload.status == STATUS_COMPLETED:
        return set_status(db, item.id, STATUS_COMPLETED, actor)
    return item


def update_item(db: Session, item_id: int, payload: ProductionUpdate, actor: User) -> ProductionItem:
    item = _locked_item(db, item_id)
    previous = serialize_item(item)

    changed_fields = payload.model_dump(exclude_unset=True)
    if not changed_fields:
        return item

    new_quantity = changed_fields.get("quantity", item.quantity)
    new_second_quality = changed_fields.get("second_quality_count", item.second_quality_count)

    if new_second_quality > new_quantity:
        raise ConflictError(
            "2. kalite adedi toplam üretim adedinden fazla olamaz.",
            code="SECOND_QUALITY_OVER_QUANTITY",
        )

    if "model_name" in changed_fields:
        item.model_name = changed_fields["model_name"]
    if "quantity" in changed_fields:
        item.quantity = changed_fields["quantity"]
    if "second_quality_count" in changed_fields:
        item.second_quality_count = changed_fields["second_quality_count"]

    item.updated_by_user_id = actor.id
    item.updated_date = datetime.now(timezone.utc)

    _add_history(db, item, actor, CHANGE_UPDATED, previous, serialize_item(item))
    db.commit()
    db.refresh(item)
    logger.info("Üretim kaydı güncellendi: #%s (%s)", item.id, actor.username)
    activity_service.log(
        db,
        user=actor,
        action="guncelleme",
        entity="uretim",
        entity_id=item.id,
        detail=f"{item.model_name} · {item.quantity} adet",
    )
    return item


def set_status(db: Session, item_id: int, status: str, actor: User) -> ProductionItem:
    item = _locked_item(db, item_id)
    previous = serialize_item(item)

    if status == item.status:
        return item

    if status == STATUS_COMPLETED:
        item.status = STATUS_COMPLETED
        item.completed_date = datetime.now(timezone.utc)
        change_type = CHANGE_COMPLETED
    else:
        item.status = STATUS_PENDING
        item.completed_date = None
        change_type = CHANGE_REOPENED

    item.updated_by_user_id = actor.id
    item.updated_date = datetime.now(timezone.utc)

    _add_history(db, item, actor, change_type, previous, serialize_item(item))
    db.commit()
    db.refresh(item)
    logger.info("Durum değişti: #%s → %s (%s)", item.id, status, actor.username)
    activity_service.log(
        db,
        user=actor,
        action="tamamlama" if status == STATUS_COMPLETED else "geri_alma",
        entity="uretim",
        entity_id=item.id,
        detail=f"{item.model_name} · {item.quantity} adet",
    )
    return item


def delete_item(db: Session, item_id: int, actor: User) -> None:
    item = _locked_item(db, item_id)
    previous = serialize_item(item)

    # Geçmiş korunur: FK SET NULL olduğu için kayıt silinmeden önce yazılır.
    history = ProductionHistory(
        production_item_id=None,
        model_name_snapshot=item.model_name,
        changed_by_user_id=actor.id,
        change_type=CHANGE_DELETED,
        previous_data=previous,
        new_data=None,
    )
    db.add(history)
    db.delete(item)
    db.commit()
    logger.info("Üretim kaydı silindi: #%s %s (%s)", item_id, previous["model_name"], actor.username)
    activity_service.log(
        db,
        user=actor,
        action="silme",
        entity="uretim",
        entity_id=item_id,
        detail=f"{previous['model_name']} · {previous['quantity']} adet",
    )


def list_history(db: Session, item_id: int) -> list[ProductionHistory]:
    return list(
        db.execute(
            select(ProductionHistory)
            .where(ProductionHistory.production_item_id == item_id)
            .order_by(ProductionHistory.changed_date.desc(), ProductionHistory.id.desc())
        ).scalars().all()
    )


def search_suggestions(db: Session, query: str, limit: int = 8) -> list[str]:
    needle = f"%{query.strip().lower()}%"
    rows = db.execute(
        select(ProductionItem.model_name)
        .where(func.lower(ProductionItem.model_name).like(needle))
        .distinct()
        .order_by(ProductionItem.model_name)
        .limit(limit)
    ).scalars().all()
    return list(rows)
