"""pytest ortamı — AYRI ve KORUMALI test veritabanı.

NEDEN AYRI VERİTABANI:
Önceden pytest, `leocontrol_test` veritabanını kullanıyordu ve her çalıştırmada
tabloları TRUNCATE ediyordu. Bu, 8013 portundaki demo/deneme uygulamasının
verisini siliyordu. Artık:

    leocontrol        → ana (gerçek kullanım)      — pytest ASLA dokunmaz
    leocontrol_test   → 8013 demo/deneme           — pytest ASLA dokunmaz
    leocontrol_pytest → SADECE otomatik testler    — pytest yalnızca buraya yazar

GÜVENLİK KİLİDİ:
Testler başlamadan önce bağlanılan veritabanı adı doğrulanır. Ad
`leocontrol_pytest` değilse testler HATA ile durur; yanlış veritabanında
TRUNCATE/DROP/DELETE çalıştırılamaz.

Veritabanı yoksa entegrasyon testleri atlanır (unit testler yine çalışır).
"""

from __future__ import annotations

import os
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app import models  # noqa: F401  (metadata'ya tüm modelleri kaydeder)
from app.core.config import settings
from app.core.deps import get_db
from app.core.security import hash_password
from app.database.base import Base
from app.main import app
from app.models.user import ROLE_ADMIN, User

# ---------------------------------------------------------------------------
# Korumalı veritabanı adı
# ---------------------------------------------------------------------------
# pytest YALNIZCA bu isimdeki veritabanına yazabilir.
PROTECTED_SAFE_DB_NAME = "leocontrol_pytest"

# Bu isimlerde ASLA işlem yapılmamalı (ana + demo veritabanları).
FORBIDDEN_DB_NAMES = {
    "leocontrol",
    "leocontrol_test",
    "leocontrol_db",
    "postgres",
    "template0",
    "template1",
}


def _derive_pytest_url() -> str:
    """TEST_DATABASE_URL'den güvenli pytest adresi türetir (aynı kullanıcı/host)."""
    base = os.getenv("TEST_DATABASE_URL") or settings.test_database_url
    if not base:
        return ""
    try:
        url = make_url(base)
        return str(url.set(database=PROTECTED_SAFE_DB_NAME))
    except Exception:
        return ""


# Öncelik: PYTEST_DATABASE_URL > settings.pytest_database_url > türetilmiş adres
TEST_DB_URL = (
    os.getenv("PYTEST_DATABASE_URL")
    or getattr(settings, "pytest_database_url", "")
    or _derive_pytest_url()
)


def _db_name_of(url: str) -> str:
    try:
        return make_url(url).database or ""
    except Exception:
        return ""


def assert_safe_database(url: str) -> None:
    """Testlerin yalnızca güvenli veritabanında çalıştığını garantiler.

    Kural ihlalinde test süreci HATA ile durur — yanlışlıkla ana veritabanında
    TRUNCATE/DROP çalışmasını engeller.
    """
    name = _db_name_of(url)
    if name in FORBIDDEN_DB_NAMES:
        raise RuntimeError(
            f"GÜVENLİK: pytest '{name}' veritabanına bağlanmaya çalışıyor. "
            f"Bu veritabanı korumalıdır. Testler yalnızca '{PROTECTED_SAFE_DB_NAME}' "
            "üzerinde çalışabilir. PYTEST_DATABASE_URL ayarını kontrol edin."
        )
    if name != PROTECTED_SAFE_DB_NAME:
        raise RuntimeError(
            f"GÜVENLİK: pytest veritabanı adı beklenen '{PROTECTED_SAFE_DB_NAME}' değil, "
            f"'{name}' geldi. Yanlış veritabanında veri silinmesini önlemek için durduruldu."
        )


def _database_available() -> bool:
    if not TEST_DB_URL:
        return False
    try:
        probe = create_engine(TEST_DB_URL, pool_pre_ping=True)
        with probe.connect() as connection:
            connection.execute(text("SELECT 1"))
        probe.dispose()
        return True
    except Exception:
        return False


DB_AVAILABLE = _database_available()
requires_db = pytest.mark.skipif(
    not DB_AVAILABLE,
    reason=(
        f"'{PROTECTED_SAFE_DB_NAME}' veritabanı yok. "
        "Oluşturmak için: scripts/create-pytest-db.ps1 veya docs/SETUP.md"
    ),
)


@pytest.fixture(scope="session")
def engine():
    if not DB_AVAILABLE:
        pytest.skip(f"'{PROTECTED_SAFE_DB_NAME}' veritabanı yok")
    # Son güvenlik kontrolü — bağlanmadan önce adı doğrula
    assert_safe_database(TEST_DB_URL)
    eng = create_engine(TEST_DB_URL)
    # Bağlandıktan sonra gerçek veritabanı adını da kontrol et
    with eng.connect() as connection:
        actual = connection.execute(text("SELECT current_database()")).scalar()
    if actual != PROTECTED_SAFE_DB_NAME:
        eng.dispose()
        raise RuntimeError(
            f"GÜVENLİK: Bağlanılan veritabanı '{actual}', beklenen "
            f"'{PROTECTED_SAFE_DB_NAME}'. Testler durduruldu."
        )
    yield eng
    eng.dispose()


@pytest.fixture(scope="session")
def session_factory(engine):
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False, class_=Session)


@pytest.fixture()
def db(session_factory) -> Iterator[Session]:
    """Her test öncesi temiz veritabanı + sabit misafir hesabı.

    Not: yalnızca `leocontrol_pytest` üzerinde çalışır (engine fixture doğrular).
    """
    session = session_factory()
    session.execute(
        text(
            "TRUNCATE production_history, admin_approvals, notes, activity_log, "
            "production_items, users RESTART IDENTITY CASCADE"
        )
    )
    session.execute(
        text(
            "INSERT INTO users (username, password_hash, role, is_active) "
            "VALUES ('misafir', NULL, 'guest', true)"
        )
    )
    session.commit()
    yield session
    session.close()


@pytest.fixture()
def client(session_factory, db) -> Iterator[TestClient]:
    """Uygulamanın DB bağımlılığını TEST veritabanına yönlendirir.

    Route'lar `Depends(get_db)` kullanır; bu yüzden override edilen
    bağımlılık `get_db`'dir.
    """

    def _override() -> Iterator[Session]:
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = _override
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def admin(db: Session) -> User:
    user = User(
        username="ayse",
        password_hash=hash_password("GizliSifre123"),
        role=ROLE_ADMIN,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture()
def admin_client(client: TestClient, admin: User) -> TestClient:
    response = client.post(
        "/api/v1/auth/login", json={"username": "ayse", "password": "GizliSifre123"}
    )
    assert response.status_code == 200, response.text
    return client


@pytest.fixture()
def guest_client(client: TestClient) -> TestClient:
    response = client.post("/api/v1/auth/guest-login")
    assert response.status_code == 200, response.text
    return client


@pytest.fixture()
def approved_admin_client(admin_client: TestClient) -> TestClient:
    response = admin_client.post(
        "/api/v1/auth/admin-mode/verify",
        json={"username": "ayse", "password": "GizliSifre123"},
    )
    assert response.status_code == 200, response.text
    return admin_client
