"""Hareket kaydı şemaları."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel

from app.models.activity_log import ActivityLog


class ActivityItem(BaseModel):
    id: int
    username: str
    action: str
    entity: str
    entity_id: int | None
    detail: str | None
    created_date: datetime

    @classmethod
    def build(cls, row: ActivityLog) -> "ActivityItem":
        return cls(
            id=row.id,
            username=row.username_snapshot,
            action=row.action,
            entity=row.entity,
            entity_id=row.entity_id,
            detail=row.detail,
            created_date=row.created_date,
        )


class ActivityListResponse(BaseModel):
    items: list[ActivityItem]
