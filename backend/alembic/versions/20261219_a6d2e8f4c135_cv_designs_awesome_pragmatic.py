"""cv: Transit is retired; Awesome and Pragmatic are added

Revision ID: a6d2e8f4c135
Revises: b7e3f9a5d246
Create Date: 2026-12-19 18:00:00.000000

- cvs.template: a CV in Transit moves to Pragmatic, the nearest new design (a clean
  sans, one column, dates beside each role).
- Downgrade: the older code knows neither new design, so both go back to Meridian.
  Transit isn't restored: a CV that was Transit stays on Meridian.

Ship with the code that knows the new designs: the API refuses the retired name.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "a6d2e8f4c135"
down_revision: str | None = "b7e3f9a5d246"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

MOVED = {"transit": "pragmatic"}
ADDED = ("awesome", "pragmatic")
FALLBACK = "meridian"


def upgrade() -> None:
    for old, new in MOVED.items():
        _move(old, new)


def downgrade() -> None:
    for new in ADDED:
        _move(new, FALLBACK)


def _move(old: str, new: str) -> None:
    op.execute(
        sa.text("UPDATE cvs SET template = :new WHERE template = :old").bindparams(old=old, new=new)
    )
