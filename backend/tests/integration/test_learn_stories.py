# ruff: noqa: F401, F811  (the fixtures of test_learn are reused by name)
"""One story, one post: twins fold into the best telling, and no edition holds a story twice.

Embeddings here are made to measure: posts on one axis sit `similarity` from it, so two of
them are `similarity ** 2` apart (0.91 -> 0.83, the moderate band; 0.95 -> 0.90, strong).
"""

from __future__ import annotations

import math
import uuid
from datetime import datetime, timedelta
from typing import Any

import httpx
import pytest
from sqlalchemy import select

from app.ai.fake import FakeAIClient
from app.core.clock import utcnow
from app.core.db import session_scope
from app.modules.learn import edition
from app.modules.learn.models import EMBEDDING_DIMENSIONS, LearnPost, LearnUserPost, PostStatus
from app.modules.learn.process import process_pending, repair_recent
from app.scripts import learn_reassess
from tests.integration.test_learn import (
    FakeWeb,
    _isolated,
    _ready,
    _today,
    _user,
    _words,
    ai,
    web,
)

MODERATE = 0.91  # two posts on one axis: 0.83 apart
STRONG = 0.95  # two posts on one axis: 0.90 apart

SD_TIMES = "OpenAI Unveils GPT-6.3 Astra: A Faster, Smarter AI Partner for Complex Work"
AI_MAGAZINE = "OpenAI GPT-6.3 Astra: Persistent Mode and Cryptography"
OPENAI = "Introducing GPT\u20116.3 Astra"
ROUNDUP = "Foundation Friday: Google, OpenAI and Meta release new AI models"
AINEWS = "[AINews] GPT-6.3 Astra: OpenAI's 11th Birthday gift is smarter"


def _vector(axis: int, own: int, similarity: float) -> list[float]:
    """A unit vector `similarity` from `axis`, the rest of it on an axis of its own."""
    vector = [0.0] * EMBEDDING_DIMENSIONS
    vector[axis] = similarity
    vector[own] = math.sqrt(1 - similarity**2)
    return vector


async def _post(
    title: str,
    source: str,
    *,
    status: PostStatus = PostStatus.READY,
    official: bool = False,
    heart: int | None = 70,
    hours_ago: float = 1,
    embedding: list[float] | None = None,
) -> uuid.UUID:
    slug = uuid.uuid4().hex[:8]
    url = f"https://{source}.example/{slug}"
    post = LearnPost(
        canonical_url=url,
        url=url,
        title=title,
        source_key=f"feed:{source}",
        source_kind="feed",
        source_name=source,
        official=official,
        status=status,
        heart=heart if status == PostStatus.READY else None,
        text=_words(source, "story", slug, "launch", "details", "notes"),
        found_at=utcnow() - timedelta(hours=hours_ago),
        embedding=embedding,
        groups=["data_ai"],
        for_everyone=True,
        depth="using",
        label="just_released",
    )
    async with session_scope() as db:
        db.add(post)
        await db.flush()
        return post.id


async def _show(user_id: uuid.UUID, post_id: uuid.UUID) -> None:
    async with session_scope() as db:
        db.add(
            LearnUserPost(
                user_id=user_id, post_id=post_id, why="Shown", depth="using", language="en"
            )
        )


async def _get(post_id: uuid.UUID) -> LearnPost:
    async with session_scope() as db:
        post = await db.get(LearnPost, post_id)
        assert post is not None
        return post


def _names(post: LearnPost) -> list[str]:
    return [item["name"] for item in post.other_sources]


@pytest.fixture
def embeds(ai: FakeAIClient, monkeypatch: pytest.MonkeyPatch) -> dict[str, list[float]]:
    """Embeddings by title, for posts processed live; any other text as the fake makes it."""
    by_title: dict[str, list[float]] = {}
    real = ai.embed

    async def embed(texts: list[str], *, purpose: str, user_id: Any = None) -> list[list[float]]:
        made = await real(texts, purpose=purpose, user_id=user_id)
        return [
            by_title.get(text.split("\n", 1)[0], vector)
            for text, vector in zip(texts, made, strict=True)
        ]

    monkeypatch.setattr(ai, "embed", embed)
    return by_title


async def test_a_story_retold_by_another_site_folds_into_its_first_telling(
    web: FakeWeb, embeds: dict[str, list[float]]
) -> None:
    embeds |= {
        SD_TIMES: _vector(0, 1, MODERATE),
        ROUNDUP: _vector(0, 2, MODERATE),
        AI_MAGAZINE: _vector(0, 3, MODERATE),
    }
    sd_times = await _post(SD_TIMES, "sdtimes", status=PostStatus.NEW, hours_ago=3)
    roundup = await _post(ROUNDUP, "siliconangle", status=PostStatus.NEW, hours_ago=3)
    await process_pending()
    magazine = await _post(AI_MAGAZINE, "aimagazine", status=PostStatus.NEW)
    await process_pending()

    kept, folded = await _get(sd_times), await _get(magazine)
    assert kept.status == PostStatus.READY
    assert (folded.status, folded.drop_reason) == (PostStatus.DROPPED, "duplicate")
    assert _names(kept) == ["aimagazine"]
    # As close in meaning, but naming nothing in common: another story.
    assert (await _get(roundup)).status == PostStatus.READY


async def test_the_official_post_arriving_later_takes_the_story_over(
    signed_in: httpx.AsyncClient, web: FakeWeb, embeds: dict[str, list[float]]
) -> None:
    await _ready(signed_in)
    await _today(signed_in)  # Learn settings, and today's (empty) edition
    user = await _user()
    embeds |= {
        SD_TIMES: _vector(0, 1, MODERATE),
        AI_MAGAZINE: _vector(0, 2, MODERATE),
        OPENAI: _vector(0, 3, MODERATE),
    }
    sd_times = await _post(SD_TIMES, "sdtimes", status=PostStatus.NEW, hours_ago=5)
    await process_pending()
    await _show(user.id, sd_times)  # in today's edition already
    magazine = await _post(AI_MAGAZINE, "aimagazine", status=PostStatus.NEW, hours_ago=4)
    await process_pending()
    openai = await _post(OPENAI, "openai", status=PostStatus.NEW, official=True)
    await process_pending()

    official, earlier = await _get(openai), await _get(sd_times)
    assert official.status == PostStatus.READY
    assert (earlier.status, earlier.drop_reason) == (PostStatus.DROPPED, "duplicate")
    assert _names(official) == ["sdtimes", "aimagazine"]
    assert (await _get(magazine)).drop_reason == "duplicate"
    # Whoever was shown the story keeps it as they saw it, and isn't shown it again.
    found = await edition.gather(user.id, utcnow())
    assert found is not None
    assert openai not in [c.post_id for c in found.candidates]


async def test_a_post_close_only_to_a_folded_telling_joins_the_story_it_was_folded_into(
    web: FakeWeb, embeds: dict[str, list[float]]
) -> None:
    # The press reports sit close to each other; the official post less close to some.
    embeds |= {
        SD_TIMES: _vector(0, 1, 1.0),
        OPENAI: _vector(0, 1, 0.83),
        AINEWS: _vector(0, 2, 0.83),  # 0.83 from SD Times, 0.69 from OpenAI
    }
    sd_times = await _post(SD_TIMES, "sdtimes", status=PostStatus.NEW, hours_ago=5)
    await process_pending()
    openai = await _post(OPENAI, "openai", status=PostStatus.NEW, official=True, hours_ago=4)
    await process_pending()
    assert (await _get(sd_times)).drop_reason == "duplicate"

    recap = await _post(AINEWS, "latentspace", status=PostStatus.NEW)
    await process_pending()
    assert (await _get(recap)).drop_reason == "duplicate"
    assert _names(await _get(openai)) == ["sdtimes", "latentspace"]


async def test_an_official_post_that_fails_the_bar_is_listed_under_the_story(
    web: FakeWeb, embeds: dict[str, list[float]], ai: FakeAIClient
) -> None:
    from tests.integration.test_learn import assess

    def thin(messages: list[dict[str, Any]], schema: Any) -> Any:
        found = assess(messages, schema)
        title = messages[1]["content"].split("\n", 1)[0]
        return found.model_copy(update={"heart": 10}) if OPENAI in title else found

    ai.on("learn.assess", thin)
    embeds |= {SD_TIMES: _vector(0, 1, MODERATE), OPENAI: _vector(0, 2, MODERATE)}
    sd_times = await _post(SD_TIMES, "sdtimes", status=PostStatus.NEW, hours_ago=5)
    await process_pending()
    openai = await _post(OPENAI, "openai", status=PostStatus.NEW, official=True)
    await process_pending()

    assert (await _get(openai)).drop_reason == "low_heart"
    kept = await _get(sd_times)
    assert kept.status == PostStatus.READY
    assert _names(kept) == ["openai"]


async def test_the_repair_folds_the_pool_into_the_best_telling_of_each_story(
    signed_in: httpx.AsyncClient, capsys: pytest.CaptureFixture[str]
) -> None:
    await _ready(signed_in)
    user = await _user()
    # Gemini Helium: the official post keeps it, whatever the others' heart or audience.
    ars = await _post(
        "Gemini Helium is available today, replacing the month-old Gemini 4 Hydrogen",
        "ars",
        heart=70,
        hours_ago=30,
        embedding=_vector(0, 1, MODERATE),
    )
    await _show(user.id, ars)
    cnbc = await _post(
        "Google launches Gemini Helium AI model that can cut coding costs",
        "cnbc",
        heart=80,
        hours_ago=20,
        embedding=_vector(0, 2, MODERATE),
    )
    google = await _post(
        "Gemini Helium",
        "blog.google",
        official=True,
        heart=65,
        hours_ago=10,
        embedding=_vector(0, 3, MODERATE),
    )
    roundup = await _post(ROUNDUP, "siliconangle", heart=75, embedding=_vector(0, 4, MODERATE))
    # Muse Glimmer 1.5: no official post; the most central keeps it, then the one shown.
    shown = await _post(
        "Meta releases Muse Glimmer 1.5 for local coding",
        "testingcatalog",
        heart=70,
        hours_ago=5,
        embedding=_vector(10, 11, STRONG),
    )
    await _show(user.id, shown)
    central = await _post(
        "Muse Glimmer 1.5 lands on phones", "engadget", heart=85, embedding=_vector(10, 12, STRONG)
    )
    older = await _post(
        "Why Muse Glimmer 1.5 matters",
        "decoder",
        heart=70,
        hours_ago=8,
        embedding=_vector(10, 13, STRONG),
    )

    stats = await repair_recent(days=3)
    assert stats.duplicates == 4
    kept = await _get(google)
    assert kept.status == PostStatus.READY
    assert sorted(_names(kept)) == ["ars", "cnbc"]
    for post_id in (ars, cnbc, shown, older):
        assert (await _get(post_id)).drop_reason == "duplicate"
    assert (await _get(roundup)).status == PostStatus.READY
    assert (await _get(central)).status == PostStatus.READY
    assert sorted(_names(await _get(central))) == ["decoder", "testingcatalog"]

    # Safe to run again: the pool tells each story once.
    await learn_reassess.run(days=3, repair=True)
    assert "folded 0 duplicates" in capsys.readouterr().out


async def test_the_shown_telling_keeps_a_story_over_an_older_one(
    signed_in: httpx.AsyncClient,
) -> None:
    older = await _post(
        "Lyria 4 lays out a song's structure", "verge", hours_ago=9, embedding=_vector(0, 1, 0.9)
    )
    shown = await _post(
        "Google announces Lyria 4 music AI", "ars", hours_ago=2, embedding=_vector(0, 2, 0.9)
    )
    await _show((await _user()).id, shown)

    stats = await repair_recent(days=3)
    assert stats.duplicates == 1
    assert (await _get(shown)).status == PostStatus.READY
    assert (await _get(older)).drop_reason == "duplicate"


async def test_an_edition_and_its_refresh_hold_each_story_once(
    signed_in: httpx.AsyncClient, web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    # One story told twice that no fold has reached yet, and a story of its own.
    first = await _post(SD_TIMES, "sdtimes", heart=90, embedding=_vector(0, 1, MODERATE))
    second = await _post(AI_MAGAZINE, "aimagazine", heart=85, embedding=_vector(0, 2, MODERATE))
    other = await _post(ROUNDUP, "siliconangle", heart=60, embedding=_vector(0, 3, MODERATE))

    body = await _today(signed_in)
    shown = [post["id"] for post in body["posts"]]
    assert str(first) in shown
    assert str(other) in shown
    assert str(second) not in shown

    # Checking for new posts doesn't bring the story back from the other site.
    from app.core.redis import get_redis
    from app.modules.learn import refresh
    from app.modules.learn.sources import registry

    await get_redis().set(refresh.COLLECTED_KEY, utcnow().isoformat())
    registry.override([])
    try:
        refreshed = await signed_in.post("/api/v1/learn/refresh")
    finally:
        registry.override(None)
    assert refreshed.json()["result"] == {"added": 0}
    async with session_scope() as db:
        rows = await db.execute(select(LearnUserPost.post_id))
        assert second not in {row[0] for row in rows}
