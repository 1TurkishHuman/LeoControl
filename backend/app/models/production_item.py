"""Üretim kaydı modeli."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

STATUS_PENDING = "yapilacak"
STATUS_COMPLETED = "bitmis"

_STATUS_CHECK = "status IN ('yapilacak','bitmis')"
# Durum ile tamamlanma tarihi tutarlı olmalı.
_COMPLETION_CHECK = (
    "(status = 'bitmis' AND completed_date IS NOT NULL) "
    "OR (status = 'yapilacak' AND completed_date IS NULL)"
)


class ProductionItem(Base):
    __tablename__ = "production_items"
    __table_args__ = (
        CheckConstraint("btrim(model_name) <> ''", name="ck_production_model_not_blank"),
        CheckConstraint("quantity > 0", name="ck_production_quantity_positive"),
        CheckConstraint(
            "second_quality_count >= 0 AND second_quality_count <= quantity",
            name="ck_production_second_quality_range",
        ),
        CheckConstraint(_STATUS_CHECK, name="ck_production_status"),
        CheckConstraint(_COMPLETION_CHECK, name="ck_production_completion_date"),
        Index("ix_production_status_created", "status", "created_date"),
        Index("ix_production_completed_date", "completed_date"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    model_name: Mapped[str] = mapped_column(String(120), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    second_quality_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default=STATUS_PENDING, server_default="yapilacak"
    )
    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    completed_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Kaydı oluşturan kullanıcı sonradan DEĞİŞTİRİLEMEZ (servis katmanı korur).
    created_by_user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="RESTRICT", name="fk_production_created_by"),
        nullable=False,
    )
    updated_by_user_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="RESTRICT", name="fk_production_updated_by"),
        nullable=True,
    )
    updated_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    created_by = relationship("User", foreign_keys=[created_by_user_id], lazy="joined")
    updated_by = relationship("User", foreign_keys=[updated_by_user_id], lazy="joined")

    @property
    def defect_rate(self) -> float:
        if self.quantity <= 0:
            return 0.0
        return round(self.second_quality_count / self.quantity * 100, 2)

    @property
    def is_completed(self) -> bool:
        return self.status == STATUS_COMPLETED
