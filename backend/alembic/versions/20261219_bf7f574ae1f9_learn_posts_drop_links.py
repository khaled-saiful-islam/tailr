"""learn: posts no longer keep doc links

Revision ID: bf7f574ae1f9
Revises: c7d2f4a8e915
Create Date: 2026-12-19 15:00:00.000000

- learn_posts.links: links that looked like official docs, gathered for the 30-minute lab.
  The lab is gone and nothing reads them.

Ship with the code that no longer writes the column: an older worker still inserts it.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "bf7f574ae1f9"
down_revision: str | None = "c7d2f4a8e915"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_column("learn_posts", "links")


def downgrade() -> None:
    # The links are not restored; every post gets an empty list.
    op.add_column(
        "learn_posts",
        sa.Column("links", JSONB, nullable=False, server_default=sa.text("'[]'::jsonb")),
    )
