"""Üretim şemaları."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.common import iso_utc

StatusLiteral = Literal["yapilacak", "bitmis"]


class ProductionCreate(BaseModel):
    model_name: str = Field(min_length=1, max_length=120)
    quantity: int = Field(gt=0, le=1_000_000)
    second_quality_count: int = Field(ge=0, le=1_000_000)
    status: StatusLiteral = "yapilacak"

    @field_validator("model_name")
    @classmethod
    def _model_name(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("Model adı boş bırakılamaz.")
        return value

    @model_validator(mode="after")
    def _second_quality_not_over_quantity(self) -> "ProductionCreate":
        if self.second_quality_count > self.quantity:
            raise ValueError("2. kalite adedi toplam üretim adedinden fazla olamaz.")
        return self


class ProductionUpdate(BaseModel):
    model_name: str | None = Field(default=None, min_length=1, max_length=120)
    quantity: int | None = Field(default=None, gt=0, le=1_000_000)
    second_quality_count: int | None = Field(default=None, ge=0, le=1_000_000)

    @field_validator("model_name")
    @classmethod
    def _model_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = " ".join(value.split())
        if not value:
            raise ValueError("Model adı boş bırakılamaz.")
        return value


class StatusUpdate(BaseModel):
    status: StatusLiteral


class PendingToggle(BaseModel):
    """Yapılacaklar tablosundaki checkbox."""

    completed: bool = True


class ProductionOut(BaseModel):
    id: int
    model_name: str
    quantity: int
    second_quality_count: int
    defect_rate: float
    status: StatusLiteral
    created_date: datetime
    completed_date: datetime | None
    created_by_user_id: int
    created_by_name: str
    updated_by_user_id: int | None
    updated_by_name: str | None
    updated_date: datetime | None

    @classmethod
    def build(cls, item: Any) -> "ProductionOut":
        return cls(
            id=item.id,
            model_name=item.model_name,
            quantity=item.quantity,
            second_quality_count=item.second_quality_count,
            defect_rate=round(item.second_quality_count / item.quantity * 100, 2)
            if item.quantity
            else 0.0,
            status=item.status,
            created_date=item.created_date,
            completed_date=item.completed_date,
            created_by_user_id=item.created_by_user_id,
            created_by_name=item.created_by.username if item.created_by else "—",
            updated_by_user_id=item.updated_by_user_id,
            updated_by_name=item.updated_by.username if item.updated_by else None,
            updated_date=item.updated_date,
        )


class ProductionListResponse(BaseModel):
    items: list[ProductionOut]
    total: int
    limit: int
    offset: int


class HistoryOut(BaseModel):
    id: int
    change_type: str
    previous_data: dict[str, Any] | None
    new_data: dict[str, Any] | None
    changed_date: datetime
    changed_by_name: str
    model_name_snapshot: str

    @classmethod
    def build(cls, row: Any) -> "HistoryOut":
        return cls(
            id=row.id,
            change_type=row.change_type,
            previous_data=row.previous_data,
            new_data=row.new_data,
            changed_date=row.changed_date,
            changed_by_name=row.changed_by.username if row.changed_by else "—",
            model_name_snapshot=row.model_name_snapshot,
        )


class HistoryListResponse(BaseModel):
    items: list[HistoryOut]


def serialize_item(item: Any) -> dict[str, Any]:
    """Geçmiş kaydına yazılacak sade anlık görüntü."""
    return {
        "model_name": item.model_name,
        "quantity": item.quantity,
        "second_quality_count": item.second_quality_count,
        "status": item.status,
        "created_date": iso_utc(item.created_date),
        "completed_date": iso_utc(item.completed_date),
    }
