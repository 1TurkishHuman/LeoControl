"""Yetkilendirme: misafir hiçbir veriyi değiştiremez."""

from __future__ import annotations

from app.models.note import Note
from app.models.production_item import STATUS_PENDING, ProductionItem
from tests.conftest import requires_db

pytestmark = requires_db


def _make_item(db, admin) -> ProductionItem:
    item = ProductionItem(
        model_name="Model A",
        quantity=100,
        second_quality_count=5,
        status=STATUS_PENDING,
        created_by_user_id=admin.id,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def _make_note(db, admin) -> Note:
    note = Note(note_text="mevcut not", created_by_user_id=admin.id)
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


def test_guest_can_read_production(admin, db, guest_client):
    _make_item(db, admin)
    response = guest_client.get("/api/v1/production")
    assert response.status_code == 200
    assert response.json()["total"] == 1


def test_guest_cannot_create_production(guest_client):
    response = guest_client.post(
        "/api/v1/production",
        json={"model_name": "Model X", "quantity": 10, "second_quality_count": 0},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "ADMIN_ONLY"


def test_guest_cannot_change_status(admin, db, guest_client):
    item = _make_item(db, admin)
    response = guest_client.patch(
        f"/api/v1/production/{item.id}/completed", json={"completed": True}
    )
    assert response.status_code == 403

    db.refresh(item)
    assert item.status == STATUS_PENDING


def test_guest_cannot_delete(admin, db, guest_client):
    item = _make_item(db, admin)
    assert guest_client.delete(f"/api/v1/production/{item.id}").status_code == 403


def test_guest_cannot_write_notes(admin, db, guest_client):
    note = _make_note(db, admin)

    assert guest_client.post("/api/v1/notes", json={"note_text": "gizli"}).status_code == 403
    assert (
        guest_client.patch(f"/api/v1/notes/{note.id}", json={"is_completed": True}).status_code
        == 403
    )
    assert guest_client.delete(f"/api/v1/notes/{note.id}").status_code == 403

    # Ama okuyabilir
    listed = guest_client.get("/api/v1/notes")
    assert listed.status_code == 200
    assert len(listed.json()["items"]) == 1


def test_guest_cannot_manage_admins(guest_client):
    assert guest_client.get("/api/v1/users/admins").status_code in (401, 403)
    response = guest_client.post(
        "/api/v1/users/admins", json={"username": "yeni", "password": "GizliSifre123"}
    )
    assert response.status_code in (401, 403)


def test_guest_can_read_reports_and_stats(admin, db, guest_client):
    _make_item(db, admin)
    assert guest_client.get("/api/v1/reports/daily").status_code == 200
    assert guest_client.get("/api/v1/stats/summary").status_code == 200
    assert guest_client.get("/api/v1/stats/last-7-days").status_code == 200


def test_unauthenticated_requests_are_rejected(client):
    assert client.get("/api/v1/production").status_code == 401
    assert client.get("/api/v1/notes").status_code == 401
