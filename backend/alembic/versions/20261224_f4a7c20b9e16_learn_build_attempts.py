"""learn_editions: count the tries at building an edition

Revision ID: f4a7c20b9e16
Revises: d81e5b3c90a2
Create Date: 2026-12-24 14:20:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = 'f4a7c20b9e16'
down_revision: str | None = 'd81e5b3c90a2'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        'learn_editions',
        sa.Column('build_attempts', sa.Integer(), server_default='0', nullable=False),
    )


def downgrade() -> None:
    op.drop_column('learn_editions', 'build_attempts')
