"""website designs: majolica and breezeblock replace broadsheet and salon

Pages saved in a removed design move to the nearest new one: Broadsheet (calm, for
business) to Breezeblock, Salon (for designers) to Majolica. Downgrading moves pages in
the new designs to Blueprint, which every version has. The CV design also called
"broadsheet" lives in another table and is untouched.

Revision ID: e4b8f2a6c013
Revises: d1a7c3e5f902
Create Date: 2026-12-19 15:30:00.000000
"""

from collections.abc import Mapping, Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "e4b8f2a6c013"
down_revision: str | None = "d1a7c3e5f902"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

REPLACED: dict[str, str] = {"broadsheet": "breezeblock", "salon": "majolica"}
RESTORED: dict[str, str] = {"majolica": "blueprint", "breezeblock": "blueprint"}

_pages = sa.table("public_profiles", sa.column("template", sa.String))


def remap(connection: sa.Connection, mapping: Mapping[str, str]) -> None:
    for old, new in mapping.items():
        connection.execute(_pages.update().where(_pages.c.template == old).values(template=new))


def upgrade() -> None:
    remap(op.get_bind(), REPLACED)


def downgrade() -> None:
    remap(op.get_bind(), RESTORED)
