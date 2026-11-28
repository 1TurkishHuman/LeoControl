"""Yönetici ekleme/silme onay kayıtları (denetim izi)."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKey, Index, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

ACTION_CREATE = "ekleme"
ACTION_DELETE = "silme"

STATUS_APPROVED = "onaylandi"
STATUS_REJECTED = "reddedildi"
STATUS_FAILED = "basarisiz"


class AdminApproval(Base):
    __tablename__ = "admin_approvals"
    __table_args__ = (
        CheckConstraint("action IN ('ekleme','silme')", name="ck_approvals_action"),
        CheckConstraint(
            "status IN ('onaylandi','reddedildi','basarisiz')", name="ck_approvals_status"
        ),
        Index("ix_approvals_created", "created_date"),
        Index("ix_approvals_action_status", "action", "status"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    action: Mapped[str] = mapped_column(String(16), nullable=False)
    requested_username: Mapped[str] = mapped_column(String(64), nullable=False)
    target_user_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="SET NULL", name="fk_approvals_target_user"),
        nullable=True,
    )
    approved_by_user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="RESTRICT", name="fk_approvals_approved_by"),
        nullable=False,
    )
    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    status: Mapped[str] = mapped_column(String(16), nullable=False)

    approved_by = relationship("User", foreign_keys=[approved_by_user_id], lazy="joined")
