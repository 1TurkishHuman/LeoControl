"""Not uçları."""

from __future__ import annotations

from fastapi import APIRouter, Response, status

from app.core.deps import AdminUser, CurrentUser, DbSession
from app.schemas.note import NoteCreate, NoteListResponse, NoteOut, NoteUpdate
from app.services import note_service

router = APIRouter(prefix="/notes", tags=["notes"])


@router.get("", response_model=NoteListResponse)
def list_notes(db: DbSession, user: CurrentUser) -> NoteListResponse:
    return NoteListResponse(items=[NoteOut.build(note) for note in note_service.list_notes(db)])


@router.post("", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
def create_note(payload: NoteCreate, db: DbSession, admin: AdminUser) -> NoteOut:
    return NoteOut.build(note_service.create_note(db, payload, admin))


@router.patch("/{note_id}", response_model=NoteOut)
def update_note(note_id: int, payload: NoteUpdate, db: DbSession, admin: AdminUser) -> NoteOut:
    return NoteOut.build(note_service.update_note(db, note_id, payload, admin))


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(note_id: int, db: DbSession, admin: AdminUser) -> Response:
    note_service.delete_note(db, note_id, admin)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
