"""A chat keeps its post: the weekly cleanup skips posts that have one."""

from __future__ import annotations

import uuid
from datetime import timedelta

import httpx
import pytest
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from app.ai.fake import FakeAIClient
from app.core.clock import utcnow
from app.core.db import session_scope
from app.modules.auth.models import User
from app.modules.learn import tasks
from app.modules.learn.chat.models import LearnChat
from app.modules.learn.models import LearnPost
from tests.integration.test_learn import (
    FakeLearnSource,
    FakeWeb,
    _fill,
    _ready,
    _today,
    ai,
    sources,
    web,
)

__all__ = ["ai", "sources", "web"]  # fixtures, used by name


async def _chat_on_first_post(client: httpx.AsyncClient) -> uuid.UUID:
    await _ready(client)
    await _fill()
    post_id = uuid.UUID((await _today(client))["posts"][0]["id"])
    async with session_scope() as db:
        user_id = (await db.execute(select(User.id))).scalar_one()
        db.add(LearnChat(user_id=user_id, post_id=post_id))
    return post_id


async def test_cleanup_keeps_a_post_that_has_a_chat(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    chatted = await _chat_on_first_post(signed_in)
    async with session_scope() as db:
        await db.execute(update(LearnPost).values(found_at=utcnow() - timedelta(days=20)))
    assert await tasks.clear_old() == 5
    async with session_scope() as db:
        left = (await db.execute(select(LearnPost.id))).scalars().all()
    assert left == [chatted]


async def test_one_chat_per_person_and_post(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post_id = await _chat_on_first_post(signed_in)
    async with session_scope() as db:
        user_id = (await db.execute(select(User.id))).scalar_one()
    with pytest.raises(IntegrityError):
        await _add_chat(user_id, post_id)


async def _add_chat(user_id: uuid.UUID, post_id: uuid.UUID) -> None:
    async with session_scope() as db:
        db.add(LearnChat(user_id=user_id, post_id=post_id))
