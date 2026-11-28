"""Uygulama yapılandırması — tek kaynak (.env)."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Uygulama
    app_name: str = "LeoControl"
    environment: str = "production"
    host: str = "0.0.0.0"
    port: int = 8000
    debug: bool = False
    api_docs_enabled: bool = False

    # Veritabanı
    database_url: str = "postgresql+psycopg://leocontrol:leocontrol@127.0.0.1:5432/leocontrol"
    test_database_url: str = ""
    # Yalnızca otomatik pytest testleri için AYRI veritabanı.
    # Boşsa TEST_DATABASE_URL'den türetilir (veritabanı adı: leocontrol_pytest).
    pytest_database_url: str = ""

    # Güvenlik
    secret_key: str = "dev-only-insecure-key-change-me"
    access_token_expire_minutes: int = 480
    admin_approval_expire_minutes: int = 5
    cookie_secure: bool = False

    # CORS
    cors_origins: str = ""

    # Bölge
    timezone: str = "Europe/Istanbul"

    # Giriş ekranı
    login_show_user_list: bool = True

    # Log
    log_level: str = "INFO"
    log_dir: str = "../logs"

    @field_validator("cors_origins")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()

    @property
    def cors_origin_list(self) -> list[str]:
        if not self.cors_origins:
            return []
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]

    @property
    def log_path(self) -> Path:
        path = Path(self.log_dir)
        if not path.is_absolute():
            path = (BACKEND_DIR / path).resolve()
        return path

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
