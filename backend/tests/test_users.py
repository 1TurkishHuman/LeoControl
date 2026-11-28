"""Yönetici ekleme/silme kuralları ve onay zorunluluğu."""

from __future__ import annotations

import pytest

from app.core.errors import ConflictError
from app.models.user import User
from app.services import user_service
from tests.conftest import requires_db

pytestmark = requires_db


def test_creating_admin_requires_approval_cookie(admin_client):
    response = admin_client.post(
        "/api/v1/users/admins", json={"username": "mehmet", "password": "GizliSifre123"}
    )
    assert response.status_code == 401
    assert response.json()["code"] == "APPROVAL_REQUIRED"


def test_admin_can_be_created_after_approval(approved_admin_client):
    response = approved_admin_client.post(
        "/api/v1/users/admins", json={"username": "mehmet", "password": "GizliSifre123"}
    )
    assert response.status_code == 201, response.text
    assert response.json()["username"] == "mehmet"

    # Yeni yönetici kendi şifresiyle giriş yapabilir
    login = approved_admin_client.post(
        "/api/v1/auth/login", json={"username": "mehmet", "password": "GizliSifre123"}
    )
    assert login.status_code == 200
    assert login.json()["user"]["role"] == "admin"


def test_duplicate_username_is_rejected(approved_admin_client):
    approved_admin_client.post(
        "/api/v1/users/admins", json={"username": "mehmet", "password": "GizliSifre123"}
    )
    duplicate = approved_admin_client.post(
        "/api/v1/users/admins", json={"username": "mehmet", "password": "BaskaSifre123"}
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "USERNAME_EXISTS"


def test_admin_cannot_delete_self(approved_admin_client, admin):
    response = approved_admin_client.delete(f"/api/v1/users/admins/{admin.id}")
    assert response.status_code == 409
    assert response.json()["code"] == "SELF_DELETE"


def test_admin_list_first_admin_cannot_be_deleted(approved_admin_client):
    listing = approved_admin_client.get("/api/v1/users/admins")
    assert listing.status_code == 200
    body = listing.json()
    assert body["active_count"] == 1
    me = next(item for item in body["items"] if item["is_current"])
    assert me["can_delete"] is False


def test_last_admin_cannot_be_removed_by_anyone(admin, db):
    """Servis seviyesinde: tek aktif yönetici varken silme reddedilir."""
    phantom = User(id=999, username="hayalet", role="admin", is_active=True)
    with pytest.raises(ConflictError) as exc:
        user_service.deactivate_admin(
            db,
            target_id=admin.id,
            approver=admin,
            current_user=phantom,
            request_username=str(admin.id),
        )
    assert exc.value.code == "LAST_ADMIN"

    db.refresh(admin)
    assert admin.is_active is True


def test_second_admin_can_be_deactivated(approved_admin_client, admin, db):
    created = approved_admin_client.post(
        "/api/v1/users/admins", json={"username": "mehmet", "password": "GizliSifre123"}
    )
    assert created.status_code == 201
    mehmet_id = created.json()["id"]

    response = approved_admin_client.delete(f"/api/v1/users/admins/{mehmet_id}")
    assert response.status_code == 204

    mehmet = db.get(User, mehmet_id)
    assert mehmet is not None
    assert mehmet.is_active is False

    # Devre dışı yönetici giriş yapamaz
    login = approved_admin_client.post(
        "/api/v1/auth/login", json={"username": "mehmet", "password": "GizliSifre123"}
    )
    assert login.status_code == 401


def test_approval_log_is_written(approved_admin_client):
    approved_admin_client.post(
        "/api/v1/users/admins", json={"username": "mehmet", "password": "GizliSifre123"}
    )
    response = approved_admin_client.get("/api/v1/users/approvals")
    assert response.status_code == 200
    items = response.json()["items"]
    assert any(item["action"] == "ekleme" and item["status"] == "onaylandi" for item in items)
