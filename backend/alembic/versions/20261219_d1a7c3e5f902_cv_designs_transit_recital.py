"""cv: Atelier and Monogram are retired; Transit and Recital take their place

Revision ID: d1a7c3e5f902
Revises: bf7f574ae1f9
Create Date: 2026-12-19 16:00:00.000000

- cvs.template: a CV in a retired design moves to the nearest new one. Atelier (colour,
  bold sans) becomes Transit; Monogram (quiet, single column, for senior roles) becomes
  Recital.
- Downgrade: the older code knows neither new design, so both go back to Meridian.

Ship with the code that knows the new designs: the API refuses the retired names.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "d1a7c3e5f902"
down_revision: str | None = "bf7f574ae1f9"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

MOVED = {"atelier": "transit", "monogram": "recital"}
FALLBACK = "meridian"


def upgrade() -> None:
    for old, new in MOVED.items():
        _move(old, new)


def downgrade() -> None:
    for new in MOVED.values():
        _move(new, FALLBACK)


def _move(old: str, new: str) -> None:
    op.execute(
        sa.text("UPDATE cvs SET template = :new WHERE template = :old").bindparams(old=old, new=new)
    )
