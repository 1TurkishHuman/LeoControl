"""Üretim kaydı değişiklik geçmişi."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import BigInteger, DateTime, ForeignKey, Index, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

CHANGE_CREATED = "olusturuldu"
CHANGE_UPDATED = "guncellendi"
CHANGE_COMPLETED = "tamamlandi"
CHANGE_REOPENED = "yeniden_acildi"
CHANGE_DELETED = "silindi"


class ProductionHistory(Base):
    __tablename__ = "production_history"
    __table_args__ = (
        Index("ix_history_item_changed", "production_item_id", "changed_date"),
        Index("ix_history_changed", "changed_date"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    # Kayıt silinse bile geçmiş korunur; bu yüzden SET NULL.
    production_item_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("production_items.id", ondelete="SET NULL", name="fk_history_item"),
        nullable=True,
    )
    # Silinen kayıtlarda model adı geçmişte okunabilsin diye anlık kopya.
    model_name_snapshot: Mapped[str] = mapped_column(String(120), nullable=False)
    changed_by_user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="RESTRICT", name="fk_history_changed_by"),
        nullable=False,
    )
    change_type: Mapped[str] = mapped_column(String(24), nullable=False)
    previous_data: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    new_data: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    changed_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    changed_by = relationship("User", foreign_keys=[changed_by_user_id], lazy="joined")
