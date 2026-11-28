"""Veritabanı gerektirmeyen birim testleri."""

from __future__ import annotations

from datetime import date, datetime, timezone

import pytest

from app.core.security import (
    create_approval_token,
    create_session_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.core.timezone import day_bounds_utc
from app.schemas.production import ProductionCreate


def test_password_hash_is_not_plain_and_verifies():
    raw = "CokGizli123"
    hashed = hash_password(raw)
    assert raw not in hashed
    assert hashed.startswith("$argon2")
    assert verify_password(raw, hashed) is True
    assert verify_password("yanlis", hashed) is False


def test_guest_without_password_never_verifies():
    assert verify_password("herhangi", None) is False


def test_session_token_roundtrip_and_type_isolation():
    token = create_session_token(1, "ayse", "admin")
    payload = decode_token(token, "session")
    assert payload is not None
    assert payload["username"] == "ayse"
    # Oturum token'ı onay token'ı olarak kullanılamaz
    assert decode_token(token, "admin_approval") is None


def test_approval_token_expires_in_configured_window():
    token = create_approval_token(1, "ayse")
    payload = decode_token(token, "admin_approval")
    assert payload is not None
    assert payload["exp"] - payload["iat"] == 5 * 60


def test_day_bounds_cover_local_day():
    start, end = day_bounds_utc(date(2026, 8, 23))
    assert start.tzinfo is not None and end.tzinfo is not None
    assert (end - start).total_seconds() == 24 * 3600
    assert start == datetime(2026, 8, 22, 21, 0, tzinfo=timezone.utc)


def test_second_quality_cannot_exceed_quantity():
    with pytest.raises(ValueError):
        ProductionCreate(model_name="A1", quantity=10, second_quality_count=11)


def test_quantity_must_be_positive():
    with pytest.raises(ValueError):
        ProductionCreate(model_name="A1", quantity=0, second_quality_count=0)


def test_model_name_is_trimmed_and_cannot_be_blank():
    payload = ProductionCreate(model_name="  Model X  ", quantity=5, second_quality_count=0)
    assert payload.model_name == "Model X"
    with pytest.raises(ValueError):
        ProductionCreate(model_name="   ", quantity=5, second_quality_count=0)
