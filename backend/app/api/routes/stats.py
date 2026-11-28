"""İstatistik uçları — tüm değerler gerçek verilerden hesaplanır."""

from __future__ import annotations

from fastapi import APIRouter

from app.core.deps import CurrentUser, DbSession
from app.schemas.report import ScatterResponse, SummaryStats
from app.services import report_service

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("/summary", response_model=SummaryStats)
def summary(db: DbSession, user: CurrentUser) -> SummaryStats:
    return report_service.summary(db)


@router.get("/last-7-days", response_model=ScatterResponse)
def last_seven_days(db: DbSession, user: CurrentUser) -> ScatterResponse:
    return report_service.last_seven_days(db)
