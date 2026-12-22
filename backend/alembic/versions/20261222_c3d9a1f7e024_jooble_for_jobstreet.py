"""radar: people who had JobStreet on get Jooble, which replaces it

Revision ID: c3d9a1f7e024
Revises: 5bec06a2fa2b
Create Date: 2026-12-22 22:00:00.000000
"""

from collections.abc import Sequence

from alembic import op

revision: str = 'c3d9a1f7e024'
down_revision: str | None = '5bec06a2fa2b'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE radars
        SET settings = jsonb_set(settings, '{sources}', settings->'sources' || '["jooble"]')
        WHERE settings->'sources' @> '["jobstreet"]'
          AND NOT settings->'sources' @> '["jooble"]'
        """
    )


def downgrade() -> None:
    op.execute(
        """
        UPDATE radars
        SET settings = jsonb_set(settings, '{sources}', (settings->'sources') - 'jooble')
        WHERE settings->'sources' @> '["jooble"]'
        """
    )
