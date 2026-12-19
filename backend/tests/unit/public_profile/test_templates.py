"""Website designs: which ones exist, their link-preview styles, and moving stored pages."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from types import ModuleType
from typing import get_args

import pytest
from pydantic import ValidationError

from app.assets.fonts import FONTS_DIR
from app.modules.public_profile.og import PALETTES
from app.modules.public_profile.schemas import TEMPLATES, PublicProfileUpdate, Template

NEW = ("bento", "terminal", "parallax")
REMOVED = ("majolica", "breezeblock", "broadsheet", "salon")
MIGRATION = Path(__file__).parents[3] / "alembic" / "versions"


def _migration() -> ModuleType:
    [path] = MIGRATION.glob("*_b7e3f9a5d246_*.py")
    spec = importlib.util.spec_from_file_location("website_templates_migration", path)
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_the_six_designs() -> None:
    assert set(TEMPLATES) == {"blueprint", "poster", "stamp", *NEW}
    assert len(TEMPLATES) == 6
    assert set(get_args(Template)) == set(TEMPLATES)


@pytest.mark.parametrize("template", NEW)
def test_new_designs_are_accepted(template: str) -> None:
    assert PublicProfileUpdate(version=1, template=template).template == template  # type: ignore[arg-type]


@pytest.mark.parametrize("template", REMOVED)
def test_removed_designs_are_refused(template: str) -> None:
    with pytest.raises(ValidationError):
        PublicProfileUpdate(version=1, template=template)  # type: ignore[arg-type]


def test_every_design_has_a_link_preview_style() -> None:
    assert set(PALETTES) == set(TEMPLATES)


@pytest.mark.parametrize("template", NEW)
def test_each_new_style_stands_on_its_own(template: str) -> None:
    """Every entry carries every field the image uses, so each can change alone."""
    assert set(PALETTES[template]) == set(PALETTES["blueprint"])


def test_stored_pages_move_to_the_nearest_new_design() -> None:
    migration = _migration()
    assert migration.revision == "b7e3f9a5d246"
    assert migration.down_revision == "e4b8f2a6c013"
    assert migration.REPLACED == {"majolica": "bento", "breezeblock": "parallax"}
    assert set(migration.REPLACED.values()) <= set(TEMPLATES)
    assert migration.RESTORED == {
        "bento": "blueprint",
        "terminal": "blueprint",
        "parallax": "blueprint",
    }


@pytest.mark.parametrize("template", NEW)
def test_link_previews_are_drawn_in_the_design(template: str) -> None:
    import uuid
    from datetime import UTC, datetime

    from app.modules.profile.document import draft_to_document
    from app.modules.public_profile.assemble import build_page
    from app.modules.public_profile.models import PublicProfile
    from app.modules.public_profile.og import og_html
    from tests.factories import sample_draft

    now = datetime(2026, 12, 19, tzinfo=UTC)
    row = PublicProfile(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        slug="nur-aina-rahman",
        visibility="public",
        template=template,
        appearance="auto",
        settings={},
        version=1,
        updated_at=now,
    )
    page = build_page(row, draft_to_document(sample_draft()), {}, base_url="x", updated_at=now)
    html = og_html(page, None)
    style = PALETTES[template]
    assert style["bg"] in html
    for name in style["fonts"]:  # its own faces, inlined for the offline renderer
        [meta] = FONTS_DIR.glob(f"{name}-*.json")
        assert f"font-family: '{json.loads(meta.read_text())['family']}'" in html
