"""Kimlik doğrulama akışları — gerçek veritabanı ile."""

from __future__ import annotations

from tests.conftest import requires_db

pytestmark = requires_db


def test_needs_setup_when_no_admin(client):
    response = client.get("/api/v1/auth/setup-status")
    assert response.status_code == 200
    assert response.json()["needs_setup"] is True


def test_setup_creates_first_admin_and_closes_setup(client):
    response = client.post(
        "/api/v1/auth/setup", json={"username": "ayse", "password": "GizliSifre123"}
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["user"]["role"] == "admin"

    assert client.get("/api/v1/auth/setup-status").json()["needs_setup"] is False

    again = client.post(
        "/api/v1/auth/setup", json={"username": "baskasi", "password": "GizliSifre123"}
    )
    assert again.status_code == 409
    assert again.json()["code"] == "SETUP_COMPLETED"


def test_login_rejects_wrong_password(admin_client):
    response = admin_client.post(
        "/api/v1/auth/login", json={"username": "ayse", "password": "yanlis-sifre"}
    )
    assert response.status_code == 401
    assert response.json()["code"] == "INVALID_CREDENTIALS"


def test_login_and_me(admin_client):
    me = admin_client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["username"] == "ayse"
    assert me.json()["user"]["role"] == "admin"


def test_logout_clears_session(admin_client):
    assert admin_client.post("/api/v1/auth/logout").status_code == 204
    assert admin_client.get("/api/v1/auth/me").status_code == 401


def test_guest_login_without_password(guest_client):
    me = guest_client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["role"] == "guest"


def test_login_accounts_list_has_no_secrets(admin_client):
    response = admin_client.get("/api/v1/auth/accounts")
    assert response.status_code == 200
    data = response.json()
    usernames = [account["username"] for account in data["accounts"]]
    assert "ayse" in usernames
    assert "misafir" in usernames

    raw = response.text.lower()
    assert "password_hash" not in raw
    assert "argon2" not in raw

    guest = next(a for a in data["accounts"] if a["role"] == "guest")
    assert guest["requires_password"] is False


def test_admin_mode_requires_valid_credentials(admin_client):
    bad = admin_client.post(
        "/api/v1/auth/admin-mode/verify",
        json={"username": "ayse", "password": "yanlis"},
    )
    assert bad.status_code == 401

    good = admin_client.post(
        "/api/v1/auth/admin-mode/verify",
        json={"username": "ayse", "password": "GizliSifre123"},
    )
    assert good.status_code == 200
    assert good.json()["active"] is True
    assert good.json()["seconds_left"] > 0
