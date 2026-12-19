"""learn: how central a post is to AI, per-person read marks, no more labs

Revision ID: c7d2f4a8e915
Revises: b4e7d1a93c60
Create Date: 2026-12-19 13:30:00.000000

- learn_posts.heart: 0-100, how central and significant the post is to the AI world.
- learn_user_posts.read_at: when the person read it (opened the explainer or the original,
  or listened).
- The 30-minute lab is gone: stored labs are deleted. Stored explainers are deleted too,
  because the explainer has a new shape; each is written again the next time it's opened.
  Their audio goes with them.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c7d2f4a8e915"
down_revision: str | None = "b4e7d1a93c60"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("learn_posts", sa.Column("heart", sa.SmallInteger(), nullable=True))
    op.add_column(
        "learn_user_posts", sa.Column("read_at", sa.DateTime(timezone=True), nullable=True)
    )
    # Reports cascade with their piece.
    op.execute("DELETE FROM learn_audio WHERE key LIKE 'piece:%'")
    op.execute("DELETE FROM learn_pieces WHERE kind IN ('lab', 'explainer')")


def downgrade() -> None:
    # Deleted labs and explainers are not restored.
    op.drop_column("learn_user_posts", "read_at")
    op.drop_column("learn_posts", "heart")
