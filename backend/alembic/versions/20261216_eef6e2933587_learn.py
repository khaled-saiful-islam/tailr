"""learn

Revision ID: eef6e2933587
Revises: 5c1e8a7f3b20
Create Date: 2026-12-16 10:00:00.000000
"""

from collections.abc import Sequence

import pgvector.sqlalchemy
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "eef6e2933587"
down_revision: str | None = "5c1e8a7f3b20"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

JSONB = postgresql.JSONB(astext_type=sa.Text())


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    ]


def upgrade() -> None:
    op.create_table(
        "learn_posts",
        sa.Column("canonical_url", sa.String(length=600), nullable=False),
        sa.Column("url", sa.String(length=1000), nullable=False),
        sa.Column("title", sa.String(length=300), nullable=False),
        sa.Column("source_key", sa.String(length=48), nullable=False),
        sa.Column("source_kind", sa.String(length=16), nullable=False),
        sa.Column("source_name", sa.String(length=120), nullable=False),
        sa.Column("official", sa.Boolean(), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "found_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.Column("fingerprint", sa.String(length=400), nullable=False),
        sa.Column("excerpt", sa.Text(), nullable=True),
        sa.Column("text", sa.Text(), nullable=True),
        sa.Column("text_url", sa.String(length=1000), nullable=True),
        sa.Column("links", JSONB, nullable=False),
        sa.Column("hint_groups", JSONB, nullable=False),
        sa.Column("other_sources", JSONB, nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("drop_reason", sa.String(length=40), nullable=True),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("claimed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("label", sa.String(length=24), nullable=True),
        sa.Column("label_reason", sa.String(length=300), nullable=True),
        sa.Column("groups", JSONB, nullable=False),
        sa.Column("for_everyone", sa.Boolean(), nullable=False),
        sa.Column("depth", sa.String(length=12), nullable=True),
        sa.Column("big_score", sa.Integer(), nullable=False),
        sa.Column("topics", JSONB, nullable=False),
        sa.Column("embedding", pgvector.sqlalchemy.vector.VECTOR(dim=1024), nullable=True),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_learn_posts")),
        sa.UniqueConstraint("canonical_url", name="uq_learn_posts_canonical_url"),
    )
    op.create_index(
        "ix_learn_posts_status_found", "learn_posts", ["status", "found_at"], unique=False
    )
    op.create_index(
        "ix_learn_posts_embedding",
        "learn_posts",
        ["embedding"],
        unique=False,
        postgresql_using="hnsw",
        postgresql_ops={"embedding": "vector_cosine_ops"},
    )

    op.create_table(
        "learn_summaries",
        sa.Column("post_id", sa.UUID(), nullable=False),
        sa.Column("depth", sa.String(length=12), nullable=False),
        sa.Column("language", sa.String(length=4), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["post_id"],
            ["learn_posts.id"],
            name=op.f("fk_learn_summaries_post_id_learn_posts"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("post_id", "depth", "language", name=op.f("pk_learn_summaries")),
    )

    op.create_table(
        "learn_settings",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("depth", sa.String(length=12), nullable=False),
        sa.Column("depth_guessed", sa.Boolean(), nullable=False),
        sa.Column("topics", JSONB, nullable=False),
        sa.Column("topics_guessed", sa.Boolean(), nullable=False),
        sa.Column("language", sa.String(length=4), nullable=False),
        sa.Column("groups", JSONB, nullable=False),
        sa.Column("groups_guessed", sa.Boolean(), nullable=False),
        sa.Column("ai_mapped", sa.Boolean(), nullable=False),
        sa.Column("next_edition_at", sa.DateTime(timezone=True), nullable=True),
        *_timestamps(),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_learn_settings_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", name=op.f("pk_learn_settings")),
    )
    op.create_index(
        op.f("ix_learn_settings_next_edition_at"),
        "learn_settings",
        ["next_edition_at"],
        unique=False,
    )

    op.create_table(
        "learn_editions",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("local_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=12), nullable=False),
        sa.Column("depth", sa.String(length=12), nullable=False),
        sa.Column("language", sa.String(length=4), nullable=False),
        sa.Column("picked_for", sa.String(length=200), nullable=False),
        sa.Column("built_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("id", sa.UUID(), nullable=False),
        *_timestamps(),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_learn_editions_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_learn_editions")),
        sa.UniqueConstraint("user_id", "local_date", name="uq_learn_editions_user_date"),
    )

    op.create_table(
        "learn_user_posts",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("post_id", sa.UUID(), nullable=False),
        sa.Column("edition_id", sa.UUID(), nullable=True),
        sa.Column("rank", sa.Integer(), nullable=False),
        sa.Column("score", sa.Integer(), nullable=False),
        sa.Column("why", sa.String(length=200), nullable=False),
        sa.Column("big", sa.Boolean(), nullable=False),
        sa.Column("depth", sa.String(length=12), nullable=False),
        sa.Column("language", sa.String(length=4), nullable=False),
        sa.Column(
            "added_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.Column("saved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("dismissed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("dismiss_reason", sa.String(length=20), nullable=True),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(
            ["edition_id"],
            ["learn_editions.id"],
            name=op.f("fk_learn_user_posts_edition_id_learn_editions"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["post_id"],
            ["learn_posts.id"],
            name=op.f("fk_learn_user_posts_post_id_learn_posts"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_learn_user_posts_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_learn_user_posts")),
        sa.UniqueConstraint("user_id", "post_id", name="uq_learn_user_posts_user_post"),
    )
    op.create_index(
        op.f("ix_learn_user_posts_edition_id"), "learn_user_posts", ["edition_id"], unique=False
    )
    op.create_index(
        op.f("ix_learn_user_posts_post_id"), "learn_user_posts", ["post_id"], unique=False
    )
    op.create_index(
        "ix_learn_user_posts_user_saved", "learn_user_posts", ["user_id", "saved_at"], unique=False
    )

    op.create_table(
        "learn_pieces",
        sa.Column("post_id", sa.UUID(), nullable=False),
        sa.Column("kind", sa.String(length=12), nullable=False),
        sa.Column("group_key", sa.String(length=40), nullable=False),
        sa.Column("depth", sa.String(length=12), nullable=False),
        sa.Column("language", sa.String(length=4), nullable=False),
        sa.Column("status", sa.String(length=12), nullable=False),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("title", sa.String(length=300), nullable=False),
        sa.Column("minutes", sa.Integer(), nullable=False),
        sa.Column("content", JSONB, nullable=True),
        sa.Column("sources", JSONB, nullable=False),
        sa.Column("checks", JSONB, nullable=True),
        sa.Column("checked_on", sa.Date(), nullable=True),
        sa.Column("created_by", sa.UUID(), nullable=True),
        sa.Column("id", sa.UUID(), nullable=False),
        *_timestamps(),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["users.id"],
            name=op.f("fk_learn_pieces_created_by_users"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["post_id"],
            ["learn_posts.id"],
            name=op.f("fk_learn_pieces_post_id_learn_posts"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_learn_pieces")),
        sa.UniqueConstraint(
            "post_id", "kind", "group_key", "depth", "language", name="uq_learn_pieces_key"
        ),
    )

    op.create_table(
        "learn_piece_reports",
        sa.Column("piece_id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("note", sa.String(length=500), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(
            ["piece_id"],
            ["learn_pieces.id"],
            name=op.f("fk_learn_piece_reports_piece_id_learn_pieces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_learn_piece_reports_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_learn_piece_reports")),
        sa.UniqueConstraint("piece_id", "user_id", name="uq_learn_piece_reports_piece_user"),
    )


def downgrade() -> None:
    op.drop_table("learn_piece_reports")
    op.drop_table("learn_pieces")
    op.drop_index("ix_learn_user_posts_user_saved", table_name="learn_user_posts")
    op.drop_index(op.f("ix_learn_user_posts_post_id"), table_name="learn_user_posts")
    op.drop_index(op.f("ix_learn_user_posts_edition_id"), table_name="learn_user_posts")
    op.drop_table("learn_user_posts")
    op.drop_table("learn_editions")
    op.drop_index(op.f("ix_learn_settings_next_edition_at"), table_name="learn_settings")
    op.drop_table("learn_settings")
    op.drop_table("learn_summaries")
    op.drop_index(
        "ix_learn_posts_embedding",
        table_name="learn_posts",
        postgresql_using="hnsw",
        postgresql_ops={"embedding": "vector_cosine_ops"},
    )
    op.drop_index("ix_learn_posts_status_found", table_name="learn_posts")
    op.drop_table("learn_posts")
