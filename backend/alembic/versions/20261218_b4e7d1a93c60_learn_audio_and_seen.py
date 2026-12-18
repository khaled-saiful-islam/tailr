"""learn audio and seen

Revision ID: b4e7d1a93c60
Revises: eef6e2933587
Create Date: 2026-12-18 10:00:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "b4e7d1a93c60"
down_revision: str | None = "eef6e2933587"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "learn_settings", sa.Column("seen_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.create_table(
        "learn_audio",
        sa.Column("key", sa.String(length=120), nullable=False),
        sa.Column("voice", sa.String(length=40), nullable=False),
        sa.Column("post_id", sa.UUID(), nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(
            ["post_id"],
            ["learn_posts.id"],
            name=op.f("fk_learn_audio_post_id_learn_posts"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_learn_audio")),
        sa.UniqueConstraint("key", "voice", name="uq_learn_audio_key_voice"),
    )
    op.create_index(op.f("ix_learn_audio_post_id"), "learn_audio", ["post_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_learn_audio_post_id"), table_name="learn_audio")
    op.drop_table("learn_audio")
    op.drop_column("learn_settings", "seen_at")
