"""Hareket kaydı uçları."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query

from app.core.deps import CurrentUser, DbSession
from app.schemas.activity import ActivityItem, ActivityListResponse
from app.services import activity_service

router = APIRouter(prefix="/activity", tags=["activity"])


@router.get("", response_model=ActivityListResponse)
def list_activity(
    db: DbSession,
    user: CurrentUser,
    limit: Annotated[int, Query(ge=1, le=100)] = 15,
) -> ActivityListResponse:
    rows = activity_service.list_activity(db, limit=limit)
    return ActivityListResponse(items=[ActivityItem.build(row) for row in rows])
