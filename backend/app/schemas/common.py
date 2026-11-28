"""Ortak Pydantic yardımcıları."""

from __future__ import annotations

from datetime import datetime, timezone

from pydantic import BaseModel, ConfigDict


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


def iso_utc(value: datetime | None) -> str | None:
    """Tüm tarihleri ISO-8601 + Z olarak döndürmek için yardımcı."""
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
