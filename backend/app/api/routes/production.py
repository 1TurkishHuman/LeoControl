"""Üretim kaydı uçları."""

from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.core.deps import AdminUser, CurrentUser, DbSession
from app.core.errors import ValidationAppError
from app.core.timezone import parse_local_date
from app.schemas.production import (
    HistoryListResponse,
    HistoryOut,
    PendingToggle,
    ProductionCreate,
    ProductionListResponse,
    ProductionOut,
    ProductionUpdate,
    StatusUpdate,
)
from app.services import production_service

router = APIRouter(prefix="/production", tags=["production"])


@router.get("", response_model=ProductionListResponse)
def list_production(
    db: DbSession,
    user: CurrentUser,
    status_filter: Annotated[str | None, Query(alias="status")] = None,
    q: str | None = None,
    day: str | None = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> ProductionListResponse:
    parsed_day: date | None = None
    if day:
        try:
            parsed_day = parse_local_date(day)
        except ValueError as exc:
            raise ValidationAppError(str(exc), code="INVALID_DATE") from exc

    items, total = production_service.list_items(
        db,
        status=status_filter,
        query=q,
        day=parsed_day,
        limit=limit,
        offset=offset,
    )
    return ProductionListResponse(
        items=[ProductionOut.build(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/suggestions")
def model_suggestions(db: DbSession, user: CurrentUser, q: str = "") -> dict[str, list[str]]:
    if len(q.strip()) < 2:
        return {"items": []}
    return {"items": production_service.search_suggestions(db, q)}


@router.get("/{item_id}", response_model=ProductionOut)
def get_production(item_id: int, db: DbSession, user: CurrentUser) -> ProductionOut:
    return ProductionOut.build(production_service.get_item(db, item_id))


@router.post("", response_model=ProductionOut, status_code=status.HTTP_201_CREATED)
def create_production(
    payload: ProductionCreate, db: DbSession, admin: AdminUser
) -> ProductionOut:
    # Yeni kayıt varsayılan olarak "yapılacak"; kullanıcı "bitmiş" seçerse anında tamamlanır.
    item = production_service.create_item(db, payload, admin)
    return ProductionOut.build(item)


@router.patch("/{item_id}", response_model=ProductionOut)
def update_production(
    item_id: int, payload: ProductionUpdate, db: DbSession, admin: AdminUser
) -> ProductionOut:
    item = production_service.update_item(db, item_id, payload, admin)
    return ProductionOut.build(item)


@router.patch("/{item_id}/status", response_model=ProductionOut)
def update_status(
    item_id: int, payload: StatusUpdate, db: DbSession, admin: AdminUser
) -> ProductionOut:
    item = production_service.set_status(db, item_id, payload.status, admin)
    return ProductionOut.build(item)


@router.patch("/{item_id}/completed", response_model=ProductionOut)
def toggle_completed(
    item_id: int, payload: PendingToggle, db: DbSession, admin: AdminUser
) -> ProductionOut:
    """Yapılacaklar tablosundaki checkbox."""
    target = "bitmis" if payload.completed else "yapilacak"
    item = production_service.set_status(db, item_id, target, admin)
    return ProductionOut.build(item)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_production(item_id: int, db: DbSession, admin: AdminUser) -> Response:
    production_service.delete_item(db, item_id, admin)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{item_id}/history", response_model=HistoryListResponse)
def item_history(item_id: int, db: DbSession, user: CurrentUser) -> HistoryListResponse:
    production_service.get_item(db, item_id)
    rows = production_service.list_history(db, item_id)
    return HistoryListResponse(items=[HistoryOut.build(row) for row in rows])
