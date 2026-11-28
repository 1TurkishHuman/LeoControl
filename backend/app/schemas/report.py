"""Rapor ve istatistik şemaları."""

from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel

from app.schemas.production import ProductionOut


class DailyReportResponse(BaseModel):
    day: date
    tab: str
    total_quantity: int
    total_second_quality: int
    items: list[ProductionOut]


class ItemReport(BaseModel):
    id: int
    model_name: str
    quantity: int
    second_quality_count: int
    defect_rate: float
    status: str
    created_date: datetime
    completed_date: datetime | None
    created_by_name: str
    updated_by_name: str | None
    is_completed_today: bool


class SummaryStats(BaseModel):
    total_production: int
    total_second_quality: int
    defect_rate: float
    today_production: int
    today_second_quality: int
    pending_count: int
    completed_count: int
    pending_quantity: int


class ScatterPoint(BaseModel):
    id: int
    model_name: str
    quantity: int
    second_quality_count: int
    defect_rate: float
    day: date
    status: str


class ScatterResponse(BaseModel):
    points: list[ScatterPoint]
    days: list[date]
