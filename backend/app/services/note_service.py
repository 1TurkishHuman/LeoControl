"""Not iş kuralları."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, lazyload

from app.core.errors import NotFoundError
from app.models.note import Note
from app.models.user import User
from app.schemas.note import NoteCreate, NoteUpdate
from app.services import activity_service

logger = logging.getLogger("leocontrol.notes")


def list_notes(db: Session, *, include_completed: bool = True) -> list[Note]:
    stmt = select(Note).options(lazyload(Note.created_by), lazyload(Note.updated_by))
    if not include_completed:
        stmt = stmt.where(Note.is_completed.is_(False))
    return list(
        db.execute(
            stmt.order_by(Note.is_completed.asc(), Note.created_date.desc())
        ).scalars().all()
    )


def create_note(db: Session, payload: NoteCreate, actor: User) -> Note:
    note = Note(
        note_text=payload.note_text,
        is_completed=False,
        created_by_user_id=actor.id,
        created_date=datetime.now(timezone.utc),
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    activity_service.log(
        db, user=actor, action="ekleme", entity="not", entity_id=note.id, detail=note.note_text[:80]
    )
    return note


def _locked_note(db: Session, note_id: int) -> Note:
    note = db.execute(
        select(Note)
        .where(Note.id == note_id)
        .options(lazyload(Note.created_by), lazyload(Note.updated_by))
        .with_for_update()
    ).scalar_one_or_none()
    if note is None:
        raise NotFoundError("Not bulunamadı.", code="NOTE_NOT_FOUND")
    return note


def update_note(db: Session, note_id: int, payload: NoteUpdate, actor: User) -> Note:
    note = _locked_note(db, note_id)
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        return note

    if "note_text" in changes and changes["note_text"] is not None:
        note.note_text = changes["note_text"]
    if "is_completed" in changes and changes["is_completed"] is not None:
        note.is_completed = changes["is_completed"]

    note.updated_by_user_id = actor.id
    note.updated_date = datetime.now(timezone.utc)
    db.commit()
    db.refresh(note)
    activity_service.log(
        db, user=actor, action="guncelleme", entity="not", entity_id=note.id, detail=note.note_text[:80]
    )
    return note


def delete_note(db: Session, note_id: int, actor: User) -> None:
    note = _locked_note(db, note_id)
    text_snapshot = note.note_text
    db.delete(note)
    db.commit()
    logger.info("Not silindi: #%s (%s)", note_id, actor.username)
    activity_service.log(
        db, user=actor, action="silme", entity="not", entity_id=note_id, detail=text_snapshot[:80]
    )
