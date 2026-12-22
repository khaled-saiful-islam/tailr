# ruff: noqa: F401, F811  (the fixtures of test_learn are reused by name)
"""Daily Read collects only for the fields people follow (reading a post costs AI)."""

from __future__ import annotations

import httpx
import pytest
from sqlalchemy import update

from app.ai.fake import FakeAIClient
from app.core.db import session_scope
from app.modules.auth.models import User
from app.modules.learn.collect import collect
from app.modules.learn.models import LearnSettings
from app.modules.learn.repository import LearnRepository
from app.modules.learn.sources import registry
from app.modules.learn.sources.base import LearnSource
from tests.integration.test_learn import FakeWeb, _isolated, _ready, _today, _user, ai, web


async def _followed() -> frozenset[str]:
    async with session_scope() as db:
        return await LearnRepository(db).followed_groups()


async def test_followed_fields_are_those_of_active_people(
    signed_in: httpx.AsyncClient, web: FakeWeb, ai: FakeAIClient
) -> None:
    assert await _followed() == frozenset()
    await _ready(signed_in)
    await _today(signed_in)  # opening Daily Read makes their settings
    user = await _user()
    async with session_scope() as db:
        await db.execute(
            update(LearnSettings)
            .where(LearnSettings.user_id == user.id)
            .values(groups=["nursing", "medicine"])
        )
    assert await _followed() == {"nursing", "medicine"}

    async with session_scope() as db:
        await db.execute(update(User).where(User.id == user.id).values(is_active=False))
    assert await _followed() == frozenset()


async def test_collecting_asks_only_for_followed_fields(
    signed_in: httpx.AsyncClient,
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _ready(signed_in)
    await _today(signed_in)
    followed = await _followed()
    assert followed
    asked: list[frozenset[str] | None] = []

    def sources_for(groups: frozenset[str] | None = None) -> list[LearnSource]:
        asked.append(groups)
        return []

    monkeypatch.setattr(registry, "enabled_sources", sources_for)
    await collect()
    assert asked == [followed]
