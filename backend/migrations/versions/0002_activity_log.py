"""Hareket kaydı tablosu (audit log).

Revision ID: 0002_activity_log
Revises: 0001_initial
Create Date: 2026-11-28
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002_activity_log"
down_revision: str | None = "0001_initial"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "activity_log",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=True),
        sa.Column("username_snapshot", sa.String(length=64), nullable=False),
        sa.Column("action", sa.String(length=16), nullable=False),
        sa.Column("entity", sa.String(length=16), nullable=False),
        sa.Column("entity_id", sa.BigInteger(), nullable=True),
        sa.Column("detail", sa.String(length=200), nullable=True),
        sa.Column(
            "created_date",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "action IN ('giris','cikis','ekleme','guncelleme','silme','tamamlama','geri_alma')",
            name="ck_activity_action",
        ),
        sa.CheckConstraint(
            "entity IN ('oturum','uretim','not','yonetici')",
            name="ck_activity_entity",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_activity_user", ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_activity_created", "activity_log", ["created_date"])
    op.create_index("ix_activity_user_created", "activity_log", ["user_id", "created_date"])


def downgrade() -> None:
    op.drop_index("ix_activity_user_created", table_name="activity_log")
    op.drop_index("ix_activity_created", table_name="activity_log")
    op.drop_table("activity_log")
