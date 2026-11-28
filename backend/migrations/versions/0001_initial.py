"""İlk şema: users, production_items, notes, admin_approvals, production_history.

Sabit misafir hesabı bu migration ile eklenir (şifresiz giriş).
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("username", sa.String(length=64), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=True),
        sa.Column("role", sa.String(length=16), nullable=False),
        sa.Column(
            "created_date",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False
        ),
        sa.CheckConstraint("role IN ('admin','guest')", name="ck_users_role"),
        sa.CheckConstraint(
            "(role = 'admin' AND password_hash IS NOT NULL) "
            "OR (role = 'guest' AND password_hash IS NULL)",
            name="ck_users_password_by_role",
        ),
        sa.CheckConstraint("btrim(username) <> ''", name="ck_users_username_not_blank"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("username", name="uq_users_username"),
    )

    op.create_table(
        "production_items",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("model_name", sa.String(length=120), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("second_quality_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="yapilacak"),
        sa.Column(
            "created_date",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("completed_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by_user_id", sa.BigInteger(), nullable=False),
        sa.Column("updated_by_user_id", sa.BigInteger(), nullable=True),
        sa.Column("updated_date", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("btrim(model_name) <> ''", name="ck_production_model_not_blank"),
        sa.CheckConstraint("quantity > 0", name="ck_production_quantity_positive"),
        sa.CheckConstraint(
            "second_quality_count >= 0 AND second_quality_count <= quantity",
            name="ck_production_second_quality_range",
        ),
        sa.CheckConstraint("status IN ('yapilacak','bitmis')", name="ck_production_status"),
        sa.CheckConstraint(
            "(status = 'bitmis' AND completed_date IS NOT NULL) "
            "OR (status = 'yapilacak' AND completed_date IS NULL)",
            name="ck_production_completion_date",
        ),
        sa.ForeignKeyConstraint(
            ["created_by_user_id"],
            ["users.id"],
            name="fk_production_created_by",
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["updated_by_user_id"],
            ["users.id"],
            name="fk_production_updated_by",
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_production_status_created", "production_items", ["status", "created_date"]
    )
    op.create_index("ix_production_completed_date", "production_items", ["completed_date"])

    op.create_table(
        "notes",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("note_text", sa.String(length=1000), nullable=False),
        sa.Column("is_completed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column(
            "created_date",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("created_by_user_id", sa.BigInteger(), nullable=False),
        sa.Column("updated_by_user_id", sa.BigInteger(), nullable=True),
        sa.Column("updated_date", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("btrim(note_text) <> ''", name="ck_notes_text_not_blank"),
        sa.ForeignKeyConstraint(
            ["created_by_user_id"], ["users.id"], name="fk_notes_created_by", ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["updated_by_user_id"], ["users.id"], name="fk_notes_updated_by", ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_notes_completed_created", "notes", ["is_completed", "created_date"])

    op.create_table(
        "admin_approvals",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("action", sa.String(length=16), nullable=False),
        sa.Column("requested_username", sa.String(length=64), nullable=False),
        sa.Column("target_user_id", sa.BigInteger(), nullable=True),
        sa.Column("approved_by_user_id", sa.BigInteger(), nullable=False),
        sa.Column(
            "created_date",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.CheckConstraint("action IN ('ekleme','silme')", name="ck_approvals_action"),
        sa.CheckConstraint(
            "status IN ('onaylandi','reddedildi','basarisiz')", name="ck_approvals_status"
        ),
        sa.ForeignKeyConstraint(
            ["approved_by_user_id"],
            ["users.id"],
            name="fk_approvals_approved_by",
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["target_user_id"],
            ["users.id"],
            name="fk_approvals_target_user",
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_approvals_created", "admin_approvals", ["created_date"])
    op.create_index("ix_approvals_action_status", "admin_approvals", ["action", "status"])

    op.create_table(
        "production_history",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("production_item_id", sa.BigInteger(), nullable=True),
        sa.Column("model_name_snapshot", sa.String(length=120), nullable=False),
        sa.Column("changed_by_user_id", sa.BigInteger(), nullable=False),
        sa.Column("change_type", sa.String(length=24), nullable=False),
        sa.Column("previous_data", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("new_data", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column(
            "changed_date",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["changed_by_user_id"],
            ["users.id"],
            name="fk_history_changed_by",
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["production_item_id"],
            ["production_items.id"],
            name="fk_history_item",
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_history_item_changed", "production_history", ["production_item_id", "changed_date"])
    op.create_index("ix_history_changed", "production_history", ["changed_date"])

    # Şifresiz misafir hesabı — giriş ekranındaki "Misafir" kartı bunu kullanır.
    op.execute(
        sa.text(
            "INSERT INTO users (username, password_hash, role, is_active) "
            "VALUES ('misafir', NULL, 'guest', true)"
        )
    )


def downgrade() -> None:
    op.drop_index("ix_history_changed", table_name="production_history")
    op.drop_index("ix_history_item_changed", table_name="production_history")
    op.drop_table("production_history")
    op.drop_index("ix_approvals_action_status", table_name="admin_approvals")
    op.drop_index("ix_approvals_created", table_name="admin_approvals")
    op.drop_table("admin_approvals")
    op.drop_index("ix_notes_completed_created", table_name="notes")
    op.drop_table("notes")
    op.drop_index("ix_production_completed_date", table_name="production_items")
    op.drop_index("ix_production_status_created", table_name="production_items")
    op.drop_table("production_items")
    op.drop_table("users")
