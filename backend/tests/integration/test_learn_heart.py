# ruff: noqa: F401, F811  (the fixtures of test_learn are reused by name)
"""Learn v3: the "AI heart" of each post, heart-first ranking, a full edition, and re-scoring."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta
from typing import Any

import httpx
import pytest
from sqlalchemy import func, select, update

from app.ai.fake import FakeAIClient
from app.ai.models import AiRun
from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.db import session_scope
from app.core.errors import UpstreamError
from app.modules.learn import repository
from app.modules.learn.ai_schemas import Assessment
from app.modules.learn.collect import collect
from app.modules.learn.models import LearnPost, LearnUserPost, PostStatus
from app.modules.learn.process import process_pending, reassess_recent, repair_recent
from app.modules.learn.ranking import NEUTRAL_HEART
from app.modules.learn.repository import LearnRepository
from app.modules.learn.sources import registry
from app.scripts import learn_reassess
from tests.integration.test_learn import (
    GPT6_TEXT,
    LORA_TEXT,
    FakeLearnSource,
    FakeWeb,
    _fill,
    _isolated,
    _raw,
    _ready,
    _today,
    _words,
    ai,
    assess,
    sources,
    web,
)

HEARTS = {
    "Gemini 5 launches with agents": 95,
    "LangGraph adds durable agent memory": 70,
    "A small tip for prompt writing": 52,
    "Hotels try AI concierges": 20,
    "tool v1.4.2": 60,
}


def hearty(messages: list[dict[str, Any]], schema: Any) -> Assessment:
    """The shared fake, with the heart these tests give each title."""
    title = messages[1]["content"].split("\n", 1)[0].removeprefix("Title: ")
    found = assess(messages, schema)
    groups = ["hospitality"] if "Hotels" in title else ["data_ai"]
    return found.model_copy(update={"heart": HEARTS.get(title, 60), "groups": groups})


def _story(title: str, word: str, key: str, **extra: Any) -> FakeLearnSource:
    url = extra.pop("url", f"https://{word}.dev/{word}")
    text = _words(word, "launch", f"{word}x", "agents", "news")
    return FakeLearnSource(key, [_raw(url, title, key, text=text, **extra)])


def _stories() -> list[FakeLearnSource]:
    return [
        _story("Gemini 5 launches with agents", "gemini", "feed:google", official=True),
        _story(
            "Gemini 5 launches with agents for developers",
            "gemini",
            "feed:verge",
            url="https://theverge.com/gemini-5",
        ),
        _story("LangGraph adds durable agent memory", "langgraph", "feed:langchain"),
        _story("A small tip for prompt writing", "prompts", "feed:tips"),
        _story("Hotels try AI concierges", "hotels", "feed:hotels"),
        _story("tool v1.4.2", "tool", "github", source_kind="github", official=True),
    ]


@pytest.fixture
def hearts(ai: FakeAIClient) -> FakeAIClient:
    return ai.on("learn.assess", hearty)


async def _posts() -> dict[str, LearnPost]:
    async with session_scope() as db:
        return {p.title: p for p in (await db.execute(select(LearnPost))).scalars()}


async def test_processing_keeps_the_heart_and_drops_what_is_not_central(
    web: FakeWeb, hearts: FakeAIClient
) -> None:
    registry.override(_stories())
    try:
        await collect()
        stats = await process_pending()
    finally:
        registry.override(None)
    assert stats.ready == 3
    posts = await _posts()
    assert posts["Gemini 5 launches with agents"].heart == 95
    assert posts["Gemini 5 launches with agents"].status == PostStatus.READY
    assert posts["Hotels try AI concierges"].drop_reason == "low_heart"
    assert posts["tool v1.4.2"].drop_reason == "patch_release"
    assert posts["A small tip for prompt writing"].status == PostStatus.READY
    prompt = hearts.calls_for("learn.assess")[0].messages[0]["content"]
    assert "heart" in prompt


async def test_the_edition_leads_with_the_heart_of_the_ai_world(
    signed_in: httpx.AsyncClient, web: FakeWeb, hearts: FakeAIClient
) -> None:
    await _ready(signed_in)
    registry.override(_stories())
    try:
        await collect()
        await process_pending()
    finally:
        registry.override(None)
    body = await _today(signed_in)
    titles = [post["title"] for post in body["posts"]]
    assert titles == [
        "Gemini 5 launches with agents",  # heart 95, told by two sites
        "LangGraph adds durable agent memory",
        "A small tip for prompt writing",
    ]
    assert [s["name"] for s in body["posts"][0]["other_sources"]] == ["Verge"]


async def test_an_edition_holds_at_most_the_edition_size_even_after_refresh(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    assert get_settings().learn_edition_size >= 20  # the default is a full day of reading
    monkeypatch.setattr(get_settings(), "learn_edition_size", 4)
    await _ready(signed_in)
    await _fill()
    assert len((await _today(signed_in))["posts"]) == 3

    names = ["gemini", "claude", "llama", "grok", "qwen"]
    registry.override([_story(f"Claude {n} launches", n, f"feed:{n}") for n in names])
    refreshed = await signed_in.post("/api/v1/learn/refresh")
    assert refreshed.json()["result"] == {"added": 1}  # room for one more
    assert len((await _today(signed_in))["posts"]) == 4

    from app.core.redis import get_redis
    from app.modules.learn import refresh

    await get_redis().delete(refresh.COLLECTED_KEY)
    registry.override([_story("Mistral 6 launches", "mistral", "feed:mistral")])
    again = await signed_in.post("/api/v1/learn/refresh")
    assert again.json()["result"] == {"added": 0}  # full for today
    async with session_scope() as db:
        shown = await db.scalar(select(func.count()).select_from(LearnUserPost))
    assert shown == 4


async def test_recent_posts_scored_before_heart_are_assessed_again(
    sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _fill()
    async with session_scope() as db:
        await db.execute(update(LearnPost).values(heart=None))
        await db.execute(
            update(LearnPost)
            .where(LearnPost.title == "Hospital nurses trial AI scribes")
            .values(status=PostStatus.DROPPED, drop_reason="not_learnable")
        )
        await db.execute(
            update(LearnPost)
            .where(LearnPost.title == "A reasoning benchmark")
            .values(found_at=utcnow() - timedelta(days=5))
        )
    embeds = len(ai.calls_for("learn.embed"))

    stats = await reassess_recent(days=3)
    assert stats.claimed == 3  # GPT-6, LoRA, and the nurses post dropped under the old rule
    assert stats.ready == 3
    posts = await _posts()
    assert posts["OpenAI ships GPT-6 agents API"].heart is not None
    assert posts["Hospital nurses trial AI scribes"].status == PostStatus.READY
    assert posts["A reasoning benchmark"].heart is None  # older than three days
    assert posts["Ten AI tools you must try"].heart is None  # dropped for another reason
    assert len(ai.calls_for("learn.embed")) == embeds  # only the assessment runs again

    assert (await reassess_recent(days=3)).claimed == 0  # nothing left to do


async def test_reassessing_stops_at_the_shared_budget(
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _fill()
    async with session_scope() as db:
        await db.execute(update(LearnPost).values(heart=None))
        db.add(
            AiRun(
                user_id=None,
                purpose="learn.assess",
                model="fake",
                prompt_tokens=90,
                completion_tokens=20,
                latency_ms=1,
                status="ok",
            )
        )
    monkeypatch.setattr(get_settings(), "learn_ai_daily_tokens", 100)
    stats = await reassess_recent(days=3)
    assert stats.stopped_for_budget
    assert stats.ready == 0
    assert all(post.heart is None for post in (await _posts()).values())


async def test_the_reassess_command(
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    capsys: pytest.CaptureFixture[str],
) -> None:
    await _fill()
    async with session_scope() as db:
        await db.execute(update(LearnPost).values(heart=None))
    await learn_reassess.run(days=3)
    out = capsys.readouterr().out
    assert "4 posts to assess again" in out
    assert "4 ready, 0 dropped" in out


ROBOTS_TEXT = _words("robots", "laundry", "folding", "grippers", "household", "demo")


async def _add(
    title: str,
    *,
    status: PostStatus = PostStatus.READY,
    heart: int | None = 70,
    text: str = ROBOTS_TEXT,
    found_at: datetime | None = None,
    **extra: Any,
) -> None:
    slug = uuid.uuid4().hex[:8]
    async with session_scope() as db:
        db.add(
            LearnPost(
                canonical_url=f"https://{slug}.dev/post",
                url=f"https://{slug}.dev/post",
                title=title,
                source_key=f"feed:{slug}",
                source_kind="feed",
                source_name=slug.title(),
                status=status,
                heart=heart,
                text=text,
                found_at=found_at or utcnow(),
                **extra,
            )
        )


async def _ai_tokens_used(tokens: int) -> None:
    async with session_scope() as db:
        db.add(
            AiRun(
                user_id=None,
                purpose="learn.assess",
                model="fake",
                prompt_tokens=tokens,
                completion_tokens=0,
                latency_ms=1,
                status="ok",
            )
        )


async def test_the_pool_counts_a_post_without_a_heart_as_average(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(repository, "POOL_LIMIT", 2)
    now = utcnow()
    await _add("Central", heart=90, found_at=now - timedelta(hours=3))
    await _add("Below average", heart=NEUTRAL_HEART - 5, found_at=now - timedelta(hours=1))
    await _add("Scored before the heart", heart=None, found_at=now - timedelta(hours=2))
    async with session_scope() as db:
        pool = await LearnRepository(db).candidates(uuid.uuid4(), now, None)
    assert [c.title for c in pool] == ["Central", "Scored before the heart"]


async def test_a_post_reassessed_into_editions_is_embedded_and_checked_for_a_twin(
    sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _fill()
    dropped: dict[str, Any] = {
        "status": PostStatus.DROPPED,
        "drop_reason": "not_learnable",
        "heart": None,
        "found_at": utcnow() - timedelta(hours=1),
    }
    # Dropped under the old rule before any embedding: GPT-6's story again, and a new one.
    await _add("GPT-6 brings an agents API", text=GPT6_TEXT, **dropped)
    await _add("Robots learn to fold laundry", **dropped)
    embeds = len(ai.calls_for("learn.embed"))

    stats = await reassess_recent(days=3)
    assert (stats.claimed, stats.ready, stats.dropped) == (2, 1, 1)
    posts = await _posts()
    again = posts["GPT-6 brings an agents API"]
    assert (again.status, again.drop_reason) == (PostStatus.DROPPED, "duplicate")
    others = posts["OpenAI ships GPT-6 agents API"].other_sources
    assert again.url in [item["url"] for item in others]
    robots = posts["Robots learn to fold laundry"]
    assert robots.status == PostStatus.READY
    assert robots.embedding is not None
    assert len(ai.calls_for("learn.embed")) == embeds + 2


async def test_reassessing_keeps_a_reserve_of_the_shared_budget_for_live_work(
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _fill()
    async with session_scope() as db:
        await db.execute(update(LearnPost).values(heart=None))
    await _ai_tokens_used(60)
    monkeypatch.setattr(get_settings(), "learn_ai_daily_tokens", 100)

    held = await reassess_recent(days=3, reserve=0.5)  # 40 left: under the 50 kept back
    assert held.stopped_for_budget
    assert held.ready == 0
    ran = await reassess_recent(days=3, reserve=0.3)  # 40 left: over the 30 kept back
    assert not ran.stopped_for_budget
    assert ran.ready == 4


async def test_the_reassess_command_takes_at_most_max_posts_and_says_what_is_left(
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    capsys: pytest.CaptureFixture[str],
) -> None:
    await _fill()
    async with session_scope() as db:
        await db.execute(update(LearnPost).values(heart=None))
    await learn_reassess.run(days=3, max_posts=3)
    out = capsys.readouterr().out
    assert "4 posts to assess again" in out
    assert "the newest 3" in out
    assert "3 ready, 0 dropped" in out
    assert "1 left" in out

    await learn_reassess.run(days=3)
    assert "1 posts to assess again" in capsys.readouterr().out


async def test_the_reassess_command_says_when_it_stops_for_the_reserve(
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    await _fill()
    async with session_scope() as db:
        await db.execute(update(LearnPost).values(heart=None))
    await _ai_tokens_used(60)
    monkeypatch.setattr(get_settings(), "learn_ai_daily_tokens", 100)
    await learn_reassess.run(days=3, reserve=0.5)
    out = capsys.readouterr().out
    assert "0 ready" in out
    assert "keep 50% of today's shared AI budget for live processing" in out
    assert "4 left" in out


async def test_the_repair_embeds_and_folds_posts_reassessed_without_a_twin_check(
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    capsys: pytest.CaptureFixture[str],
) -> None:
    await _fill()
    lora = (await _posts())["Fine-tuning small models with LoRA"]
    # Made ready by a reassess that neither embedded them nor looked for a twin.
    await _add("GPT-6 brings an agents API", text=GPT6_TEXT)
    await _add("Robots learn to fold laundry")
    # Revived from a drop with its old embedding: LoRA's story again, as central as the
    # first telling, so the older keeps it.
    await _add("LoRA on one GPU", text=LORA_TEXT, embedding=list(lora.embedding), heart=lora.heart)
    embeds = len(ai.calls_for("learn.embed"))

    stats = await repair_recent(days=3)
    assert (stats.embedded, stats.duplicates) == (2, 2)
    posts = await _posts()
    assert posts["GPT-6 brings an agents API"].drop_reason == "duplicate"
    assert posts["LoRA on one GPU"].drop_reason == "duplicate"
    for kept in ("OpenAI ships GPT-6 agents API", "Fine-tuning small models with LoRA"):
        assert posts[kept].status == PostStatus.READY
    assert posts["Robots learn to fold laundry"].status == PostStatus.READY
    assert posts["Robots learn to fold laundry"].embedding is not None
    assert len(ai.calls_for("learn.embed")) == embeds + 2

    # Safe to run again: nothing left to embed or fold.
    await learn_reassess.run(days=3, repair=True)
    out = capsys.readouterr().out
    assert "embedded 0, folded 0 duplicates" in out
    assert len(ai.calls_for("learn.embed")) == embeds + 2


async def test_a_post_whose_embedding_fails_is_left_for_the_next_run(
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _fill()
    dropped = {"status": PostStatus.DROPPED, "drop_reason": "not_learnable", "heart": None}
    await _add("Robots learn to fold laundry", **dropped)
    await _add("Robots learn to stack plates", embedding=None)

    async def embedding_down(*args: Any, **kwargs: Any) -> list[list[float]]:
        raise UpstreamError("The embedding service is down.")

    monkeypatch.setattr(ai, "embed", embedding_down)
    stats = await reassess_recent(days=3)
    assert (stats.ready, stats.failed) == (0, 1)
    robots = (await _posts())["Robots learn to fold laundry"]
    assert (robots.status, robots.heart) == (PostStatus.DROPPED, None)  # as it was

    repaired = await repair_recent(days=3)
    assert (repaired.embedded, repaired.failed) == (0, 1)

    # Over the reserve, the repair stops embedding (and says so) but still folds twins.
    await _ai_tokens_used(60)
    monkeypatch.setattr(get_settings(), "learn_ai_daily_tokens", 100)
    held = await repair_recent(days=3, reserve=0.5)
    assert held.stopped_for_budget
    assert held.failed == 0
