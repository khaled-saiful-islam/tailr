"""Earlier posts: what earlier editions showed stays on the page, read marks and all, for as
long as posts are kept. Paged by whole days, newest first."""

from __future__ import annotations

import uuid
from datetime import date, timedelta
from typing import Any

import httpx
import pytest
from sqlalchemy import update

from app.ai.fake import FakeAIClient
from app.core.clock import local_today
from app.core.config import get_settings
from app.core.db import session_scope
from app.modules.learn import service
from app.modules.learn.models import LearnUserPost
from app.modules.learn.repository import LearnRepository
from tests.integration.test_learn import (
    API,
    FakeLearnSource,
    FakeWeb,
    _fill,
    _ready,
    _today,
    _user,
    ai,
    sources,
    web,
)

__all__ = ["ai", "sources", "web"]  # fixtures, used by name


async def _earlier(client: httpx.AsyncClient, before: str | None = None) -> dict[str, Any]:
    query = f"?before={before}" if before else ""
    response = await client.get(f"{API}/earlier{query}")
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


def _ids(page: dict[str, Any]) -> list[str]:
    return [p["id"] for p in page["posts"]]


async def _move(post_ids: list[str], day: date) -> None:
    """Put these posts in the person's edition for that day, as if shown then."""
    user = await _user()
    async with session_scope() as db:
        repo = LearnRepository(db)
        edition_id = await repo.start_edition(user.id, day, "using", "en")
        if edition_id is None:
            found = await repo.edition(user.id, day)
            assert found is not None
            edition_id = found.id
        await db.execute(
            update(LearnUserPost)
            .where(
                LearnUserPost.user_id == user.id,
                LearnUserPost.post_id.in_([uuid.UUID(p) for p in post_ids]),
            )
            .values(edition_id=edition_id)
        )


async def _local_today() -> date:
    return local_today((await _user()).timezone)


async def test_posts_are_kept_a_week() -> None:
    assert get_settings().learn_retention_days == 7


async def test_yesterdays_posts_stay_with_their_read_marks(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    posts = [p["id"] for p in (await _today(signed_in))["posts"]]
    assert await _earlier(signed_in) == {"posts": [], "next": None}  # today isn't earlier

    await signed_in.post(f"{API}/posts/{posts[0]}/read")
    await _move(posts, await _local_today() - timedelta(days=1))

    page = await _earlier(signed_in)
    assert _ids(page) == posts  # in the order they were shown
    assert [p["read"] for p in page["posts"]] == [True, False, False]
    assert not any(p["new"] for p in page["posts"])
    assert page["next"] is None

    # Reading one of them the next day marks it there too.
    assert (await signed_in.post(f"{API}/posts/{posts[1]}/read")).status_code == 204
    assert [p["read"] for p in (await _earlier(signed_in))["posts"]] == [True, True, False]


async def test_earlier_posts_go_back_as_long_as_posts_are_kept(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    first, second, third = [p["id"] for p in (await _today(signed_in))["posts"]]
    today = await _local_today()
    keep = get_settings().learn_retention_days
    await _move([first], today - timedelta(days=2))
    await _move([second], today - timedelta(days=keep))
    await _move([third], today - timedelta(days=keep + 1))

    assert _ids(await _earlier(signed_in)) == [first, second]  # newest day first

    # A post put aside with "Not for me" leaves the list.
    await signed_in.post(f"{API}/posts/{first}/not-for-me", json={"reason": None})
    assert _ids(await _earlier(signed_in)) == [second]


async def test_earlier_posts_come_a_few_whole_days_at_a_time(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(service, "EARLIER_PAGE", 2)
    await _ready(signed_in)
    await _fill()
    first, second, third = [p["id"] for p in (await _today(signed_in))["posts"]]
    today = await _local_today()
    await _move([first], today - timedelta(days=1))
    await _move([second], today - timedelta(days=2))
    await _move([third], today - timedelta(days=4))

    page = await _earlier(signed_in)
    assert _ids(page) == [first, second]
    assert page["next"] == str(today - timedelta(days=2))

    rest = await _earlier(signed_in, page["next"])
    assert _ids(rest) == [third]
    assert rest["next"] is None

    # A day is never split: one day of two posts fills a page of two by itself.
    await _move([second], today - timedelta(days=1))
    page = await _earlier(signed_in)
    assert sorted(_ids(page)) == sorted([first, second])
    assert page["next"] == str(today - timedelta(days=1))
