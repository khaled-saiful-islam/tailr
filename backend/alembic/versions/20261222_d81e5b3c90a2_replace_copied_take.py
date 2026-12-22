"""matches: replace the example sentence the AI copied as its take on a job

Revision ID: d81e5b3c90a2
Revises: c3d9a1f7e024
Create Date: 2026-12-22 22:40:00.000000
"""

from collections.abc import Sequence

from alembic import op

revision: str = 'd81e5b3c90a2'
down_revision: str | None = 'c3d9a1f7e024'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """The review's own first reason takes the sentence's place (and isn't listed twice)."""
    op.execute(
        """
        UPDATE matches
        SET review = review || jsonb_build_object(
            'headline', review->'why'->0,
            'why', COALESCE((review->'why') - 0, '[]'::jsonb)
        )
        WHERE review->>'headline' LIKE
            'Your RAG assistant work maps straight onto their support chatbot%'
        """
    )


def downgrade() -> None:
    """The copied sentence was wrong, so it isn't put back."""
