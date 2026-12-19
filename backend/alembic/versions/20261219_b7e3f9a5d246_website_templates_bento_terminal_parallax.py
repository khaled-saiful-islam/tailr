"""website designs: bento, terminal and parallax replace majolica and breezeblock

Pages saved in a removed design move to the nearest new one: Majolica (tiles, for
designers) to Bento, Breezeblock (light and depth) to Parallax. Terminal is new and
replaces nothing. Downgrading moves pages in the new designs to Blueprint, which every
version has. CV designs live in another table and are untouched.

Revision ID: b7e3f9a5d246
Revises: e4b8f2a6c013
Create Date: 2026-12-19 17:30:00.000000
"""

from collections.abc import Mapping, Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "b7e3f9a5d246"
down_revision: str | None = "e4b8f2a6c013"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

REPLACED: dict[str, str] = {"majolica": "bento", "breezeblock": "parallax"}
RESTORED: dict[str, str] = {
    "bento": "blueprint",
    "terminal": "blueprint",
    "parallax": "blueprint",
}

_pages = sa.table("public_profiles", sa.column("template", sa.String))


def remap(connection: sa.Connection, mapping: Mapping[str, str]) -> None:
    for old, new in mapping.items():
        connection.execute(_pages.update().where(_pages.c.template == old).values(template=new))


def upgrade() -> None:
    remap(op.get_bind(), REPLACED)


def downgrade() -> None:
    remap(op.get_bind(), RESTORED)
