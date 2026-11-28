"""Üretim, geçmiş, rapor ve istatistik akışları."""

from __future__ import annotations

from tests.conftest import requires_db

pytestmark = requires_db


def _create(admin_client, model="Model A", quantity=100, second_quality=5):
    response = admin_client.post(
        "/api/v1/production",
        json={
            "model_name": model,
            "quantity": quantity,
            "second_quality_count": second_quality,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_create_records_author_and_defaults(admin_client):
    item = _create(admin_client)
    assert item["status"] == "yapilacak"
    assert item["created_by_name"] == "ayse"
    assert item["completed_date"] is None
    assert item["defect_rate"] == 5.0


def test_author_cannot_be_changed_on_update(admin_client):
    item = _create(admin_client)
    updated = admin_client.patch(
        f"/api/v1/production/{item['id']}",
        json={"quantity": 120, "second_quality_count": 10},
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["created_by_name"] == "ayse"
    assert body["updated_by_name"] == "ayse"
    assert body["created_by_user_id"] == item["created_by_user_id"]
    assert body["quantity"] == 120


def test_update_writes_history(admin_client):
    item = _create(admin_client)
    admin_client.patch(f"/api/v1/production/{item['id']}", json={"quantity": 150})

    history = admin_client.get(f"/api/v1/production/{item['id']}/history")
    assert history.status_code == 200
    rows = history.json()["items"]
    types = [row["change_type"] for row in rows]
    assert "olusturuldu" in types
    assert "guncellendi" in types

    updated_row = next(row for row in rows if row["change_type"] == "guncellendi")
    assert updated_row["previous_data"]["quantity"] == 100
    assert updated_row["new_data"]["quantity"] == 150
    assert updated_row["changed_by_name"] == "ayse"


def test_completing_item_moves_it_between_tables(admin_client):
    item = _create(admin_client)

    done = admin_client.patch(
        f"/api/v1/production/{item['id']}/completed", json={"completed": True}
    )
    assert done.status_code == 200
    assert done.json()["status"] == "bitmis"
    assert done.json()["completed_date"] is not None

    pending = admin_client.get("/api/v1/production", params={"status": "yapilacak"}).json()
    completed = admin_client.get("/api/v1/production", params={"status": "bitmis"}).json()
    assert pending["total"] == 0
    assert completed["total"] == 1

    # Geri alma da çalışmalı
    reopened = admin_client.patch(
        f"/api/v1/production/{item['id']}/completed", json={"completed": False}
    )
    assert reopened.json()["status"] == "yapilacak"
    assert reopened.json()["completed_date"] is None


def test_daily_report_separates_tabs(admin_client):
    item = _create(admin_client)
    admin_client.patch(f"/api/v1/production/{item['id']}/completed", json={"completed": True})

    completed = admin_client.get(
        "/api/v1/reports/daily", params={"tab": "completed"}
    ).json()
    assert completed["tab"] == "completed"
    assert completed["total_quantity"] == 100
    assert completed["total_second_quality"] == 5
    assert len(completed["items"]) == 1

    created = admin_client.get("/api/v1/reports/daily", params={"tab": "created"}).json()
    assert created["tab"] == "created"
    assert len(created["items"]) == 1


def test_item_report_has_defect_rate(admin_client):
    item = _create(admin_client, quantity=200, second_quality=50)
    report = admin_client.get(f"/api/v1/reports/items/{item['id']}")
    assert report.status_code == 200
    body = report.json()
    assert body["defect_rate"] == 25.0
    assert body["created_by_name"] == "ayse"


def test_stats_are_computed_from_real_data(admin_client):
    _create(admin_client, quantity=100, second_quality=10)
    second = _create(admin_client, model="Model B", quantity=100, second_quality=10)
    admin_client.patch(f"/api/v1/production/{second['id']}/completed", json={"completed": True})

    summary = admin_client.get("/api/v1/stats/summary").json()
    assert summary["total_production"] == 200
    assert summary["total_second_quality"] == 20
    assert summary["defect_rate"] == 10.0
    assert summary["today_production"] == 100
    assert summary["pending_count"] == 1
    assert summary["completed_count"] == 1


def test_scatter_has_one_point_per_item(admin_client):
    _create(admin_client, model="Ayni Model", quantity=100, second_quality=5)
    _create(admin_client, model="Ayni Model", quantity=200, second_quality=40)

    points = admin_client.get("/api/v1/stats/last-7-days").json()["points"]
    assert len(points) == 2
    rates = sorted(point["defect_rate"] for point in points)
    assert rates == [5.0, 20.0]
    assert all(point["quantity"] > 0 for point in points)


def test_search_and_date_filter(admin_client):
    _create(admin_client, model="Kaplan 200")
    _create(admin_client, model="Aslan 100")

    found = admin_client.get("/api/v1/production", params={"q": "kaplan"}).json()
    assert found["total"] == 1
    assert found["items"][0]["model_name"] == "Kaplan 200"

    today = admin_client.get("/api/v1/reports/daily").json()["day"]
    filtered = admin_client.get("/api/v1/production", params={"day": today}).json()
    assert filtered["total"] == 2


def test_delete_keeps_history_and_removes_item(admin_client, db):
    item = _create(admin_client)
    assert admin_client.delete(f"/api/v1/production/{item['id']}").status_code == 204
    assert admin_client.get(f"/api/v1/production/{item['id']}").status_code == 404

    from app.models.production_history import CHANGE_DELETED, ProductionHistory

    # Uygulama ayrı bir oturumda yazdığı için yerel oturumun önbelleğini tazele.
    db.expire_all()
    deleted_rows = (
        db.query(ProductionHistory)
        .filter(ProductionHistory.change_type == CHANGE_DELETED)
        .all()
    )
    assert len(deleted_rows) == 1
    assert deleted_rows[0].production_item_id is None
    assert deleted_rows[0].model_name_snapshot == "Model A"


def test_invalid_second_quality_is_rejected(admin_client):
    response = admin_client.post(
        "/api/v1/production",
        json={"model_name": "Hatali", "quantity": 10, "second_quality_count": 11},
    )
    assert response.status_code == 422


def test_notes_crud(admin_client):
    created = admin_client.post("/api/v1/notes", json={"note_text": "İlk not"})
    assert created.status_code == 201
    note = created.json()
    assert note["created_by_name"] == "ayse"

    completed = admin_client.patch(
        f"/api/v1/notes/{note['id']}", json={"is_completed": True}
    )
    assert completed.status_code == 200
    assert completed.json()["is_completed"] is True

    assert admin_client.delete(f"/api/v1/notes/{note['id']}").status_code == 204
    assert admin_client.get("/api/v1/notes").json()["items"] == []
