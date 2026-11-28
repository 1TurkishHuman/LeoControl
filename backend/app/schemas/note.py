"""Not şemaları."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field, field_validator


class NoteCreate(BaseModel):
    note_text: str = Field(min_length=1, max_length=1000)

    @field_validator("note_text")
    @classmethod
    def _text(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("Not metni boş bırakılamaz.")
        return value


class NoteUpdate(BaseModel):
    note_text: str | None = Field(default=None, min_length=1, max_length=1000)
    is_completed: bool | None = None

    @field_validator("note_text")
    @classmethod
    def _text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = " ".join(value.split())
        if not value:
            raise ValueError("Not metni boş bırakılamaz.")
        return value


class NoteOut(BaseModel):
    id: int
    note_text: str
    is_completed: bool
    created_date: datetime
    created_by_name: str
    updated_by_name: str | None
    updated_date: datetime | None

    @classmethod
    def build(cls, note: Any) -> "NoteOut":
        return cls(
            id=note.id,
            note_text=note.note_text,
            is_completed=note.is_completed,
            created_date=note.created_date,
            created_by_name=note.created_by.username if note.created_by else "—",
            updated_by_name=note.updated_by.username if note.updated_by else None,
            updated_date=note.updated_date,
        )


class NoteListResponse(BaseModel):
    items: list[NoteOut]
