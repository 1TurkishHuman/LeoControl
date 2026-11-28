"""Hareket kaydı (audit log).

Kim, ne zaman, ne yaptı? Girişler ve tüm yazma işlemleri burada tutulur.
Kart olarak panelde gösterilir.

Not: Kayıtlar SİLİNMEZ; kullanıcı silinse bile `username_snapshot` ile
isim geçmişte görünmeye devam eder.
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKey, Index, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

# Eylem türleri
ACTION_LOGIN = "giris"
ACTION_LOGOUT = "cikis"
ACTION_CREATE = "ekleme"
ACTION_UPDATE = "guncelleme"
ACTION_DELETE = "silme"
ACTION_COMPLETE = "tamamlama"
ACTION_REOPEN = "geri_alma"

# Varlık türleri
ENTITY_SESSION = "oturum"
ENTITY_PRODUCTION = "uretim"
ENTITY_NOTE = "not"
ENTITY_ADMIN = "yonetici"


class ActivityLog(Base):
    __tablename__ = "activity_log"
    __table_args__ = (
        CheckConstraint(
            "action IN ('giris','cikis','ekleme','guncelleme','silme','tamamlama','geri_alma')",
            name="ck_activity_action",
        ),
        CheckConstraint(
            "entity IN ('oturum','uretim','not','yonetici')",
            name="ck_activity_entity",
        ),
        Index("ix_activity_created", "created_date"),
        Index("ix_activity_user_created", "user_id", "created_date"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="SET NULL", name="fk_activity_user"),
        nullable=True,
    )
    # Kullanıcı silinse/pasifleşse bile isim görünsün.
    username_snapshot: Mapped[str] = mapped_column(String(64), nullable=False)
    action: Mapped[str] = mapped_column(String(16), nullable=False)
    entity: Mapped[str] = mapped_column(String(16), nullable=False)
    entity_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    # "Modern Gardırop" / "Kesim bıçağı değişimi..." gibi kısa açıklama
    detail: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    user = relationship("User", lazy="joined")
