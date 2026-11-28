"""Rapor uçları."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query

from app.core.deps import CurrentUser, DbSession
from app.core.errors import ValidationAppError
from app.core.timezone import parse_local_date
from app.schemas.report import DailyReportResponse, ItemReport
from app.services import report_service

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/daily", response_model=DailyReportResponse)
def daily_report(
    db: DbSession,
    user: CurrentUser,
    day: str | None = None,
    tab: Annotated[str, Query(pattern="^(created|completed)$")] = "completed",
) -> DailyReportResponse:
    try:
        parsed = parse_local_date(day)
    except ValueError as exc:
        raise ValidationAppError(str(exc), code="INVALID_DATE") from exc
    return report_service.daily_report(db, parsed, tab)


@router.get("/items/{item_id}", response_model=ItemReport)
def item_report(item_id: int, db: DbSession, user: CurrentUser) -> ItemReport:
    return report_service.item_report(db, item_id)
