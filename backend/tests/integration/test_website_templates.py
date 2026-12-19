"""Website designs end to end: the API takes only current designs, and stored pages in a
removed design move to the nearest new one (and back to Blueprint on downgrade)."""

from __future__ import annotations

import importlib.util
from pathlib import Path
from types import ModuleType

import httpx
import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncConnection

from app.modules.profile.document import draft_to_document
from tests.factories import sample_draft

VERSIONS = Path(__file__).parents[2] / "alembic" / "versions"
NEW = ("bento", "terminal", "parallax")
REMOVED = ("majolica", "breezeblock")


@pytest.fixture
def migration() -> ModuleType:
    [path] = VERSIONS.glob("*_b7e3f9a5d246_*.py")
    spec = importlib.util.spec_from_file_location("website_templates", path)
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


async def _page(client: httpx.AsyncClient) -> dict[str, object]:
    document = draft_to_document(sample_draft()).model_dump(mode="json")
    await client.put("/api/v1/profile", json={"document": document, "version": 0})
    response = await client.get("/api/v1/public-profile")
    assert response.status_code == 200, response.text
    return response.json()  # type: ignore[no-any-return]


async def _templates(connection: AsyncConnection) -> list[str]:
    rows = await connection.execute(text("SELECT template FROM public_profiles"))
    return [row[0] for row in rows]


async def _page_in(connection: AsyncConnection, template: str) -> None:
    await connection.execute(text("UPDATE public_profiles SET template = :t"), {"t": template})


@pytest.mark.parametrize("template", NEW)
async def test_new_designs_can_be_chosen(signed_in: httpx.AsyncClient, template: str) -> None:
    current = await _page(signed_in)
    response = await signed_in.put(
        "/api/v1/public-profile", json={"version": current["version"], "template": template}
    )
    assert response.status_code == 200, response.text
    assert response.json()["template"] == template


@pytest.mark.parametrize("template", REMOVED)
async def test_removed_designs_are_refused(signed_in: httpx.AsyncClient, template: str) -> None:
    current = await _page(signed_in)
    response = await signed_in.put(
        "/api/v1/public-profile", json={"version": current["version"], "template": template}
    )
    assert response.status_code == 422


@pytest.mark.parametrize(("stored", "moved"), [("majolica", "bento"), ("breezeblock", "parallax")])
async def test_removed_designs_move_and_come_back(
    signed_in: httpx.AsyncClient,
    connection: AsyncConnection,
    migration: ModuleType,
    stored: str,
    moved: str,
) -> None:
    await _page(signed_in)
    await _page_in(connection, stored)

    await connection.run_sync(lambda sync: migration.remap(sync, migration.REPLACED))
    assert await _templates(connection) == [moved]

    await connection.run_sync(lambda sync: migration.remap(sync, migration.RESTORED))
    assert await _templates(connection) == ["blueprint"]


@pytest.mark.parametrize("template", NEW)
async def test_downgrade_moves_new_designs_to_blueprint(
    signed_in: httpx.AsyncClient,
    connection: AsyncConnection,
    migration: ModuleType,
    template: str,
) -> None:
    await _page(signed_in)
    await _page_in(connection, template)
    await connection.run_sync(lambda sync: migration.remap(sync, migration.RESTORED))
    assert await _templates(connection) == ["blueprint"]


@pytest.mark.parametrize("template", ["stamp", "poster"])
async def test_other_designs_stay(
    signed_in: httpx.AsyncClient,
    connection: AsyncConnection,
    migration: ModuleType,
    template: str,
) -> None:
    await _page(signed_in)
    await _page_in(connection, template)
    await connection.run_sync(lambda sync: migration.remap(sync, migration.REPLACED))
    await connection.run_sync(lambda sync: migration.remap(sync, migration.RESTORED))
    assert await _templates(connection) == [template]
