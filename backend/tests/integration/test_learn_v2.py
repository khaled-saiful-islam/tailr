# ruff: noqa: F401, F811  (the fixtures of test_learn are reused by name)
"""Learn v2: news and "new", refresh, read-aloud audio, order, and "Not for me" for good."""

from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timedelta
from typing import Any

import httpx
import pytest
from sqlalchemy import delete, func, select, update

from app.ai.fake import FakeAIClient
from app.core import rate_limit
from app.core.db import session_scope
from app.core.errors import UpstreamError
from app.core.redis import get_redis
from app.modules.background.models import BackgroundTask, TaskStatus
from app.modules.learn import audio, refresh, tasks
from app.modules.learn.audio import READING
from app.modules.learn.collect import collect
from app.modules.learn.models import (
    LearnAudio,
    LearnEdition,
    LearnPiece,
    LearnPost,
    LearnSettings,
    LearnSummary,
    LearnUserPost,
)
from app.modules.learn.process import process_pending
from app.modules.learn.sources import registry
from tests.background import done
from tests.integration.test_learn import (
    API,
    FakeLearnSource,
    FakeWeb,
    _fill,
    _lora_post,
    _raw,
    _ready,
    _second_user,
    _today,
    _user,
    _words,
    ai,
    sources,
    web,
)


class CountingSource(FakeLearnSource):
    """A source that remembers how many times it was asked."""

    fetches = 0

    async def fetch(self, now: datetime) -> list[Any]:
        self.fetches += 1
        return await super().fetch(now)


def _later(title: str, word: str, url: str | None = None) -> CountingSource:
    text = _words(word, "launch", f"{word}x", "news")
    post = _raw(url or f"https://example.com/{word}", title, "feed:later", text=text)
    return CountingSource("feed:later", [post])


async def _news(client: httpx.AsyncClient) -> dict[str, Any]:
    response = await client.get(f"{API}/news")
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


async def _refresh(client: httpx.AsyncClient) -> dict[str, Any]:
    response = await client.post(f"{API}/refresh")
    assert response.status_code == 202, response.text
    task: dict[str, Any] = response.json()
    return task


# ── news and "new" ───────────────────────────────────────────────────────────


async def test_news_needs_setup_without_settings(signed_in: httpx.AsyncClient) -> None:
    assert await _news(signed_in) == {
        "state": "needs_setup",
        "total": 0,
        "unseen": 0,
        "unread": 0,
        "posts": [],
    }
    assert (await signed_in.post(f"{API}/seen")).status_code == 204  # no row: a no-op


async def test_news_counts_unseen_then_seen_clears_them(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    today = await _today(signed_in)
    assert all(post["new"] is True for post in today["posts"])  # never opened before

    news = await _news(signed_in)
    assert news["state"] == "ready"
    assert (news["total"], news["unseen"]) == (3, 3)
    assert len(news["posts"]) == 3

    assert (await signed_in.post(f"{API}/seen")).status_code == 204
    after = await _news(signed_in)
    assert (after["total"], after["unseen"]) == (3, 0)
    assert all(post["new"] is False for post in (await _today(signed_in))["posts"])


async def test_news_leads_with_what_is_new_and_shows_three(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    await _today(signed_in)
    await signed_in.post(f"{API}/seen")

    registry.override([_later("Gemini 4 arrives for everyone", "gemini")])
    assert (await _refresh(signed_in))["result"] == {"added": 1}

    news = await _news(signed_in)
    assert (news["total"], news["unseen"]) == (4, 1)
    assert news["posts"][0]["title"] == "Gemini 4 arrives for everyone"
    assert [p["new"] for p in news["posts"]] == [True, False, False]
    # Saved never marks anything new.
    gemini = news["posts"][0]["id"]
    await signed_in.put(f"{API}/posts/{gemini}/saved")
    assert [p["new"] for p in (await signed_in.get(f"{API}/saved")).json()["posts"]] == [False]


async def test_news_ignores_posts_put_aside(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    first = (await _today(signed_in))["posts"][0]["id"]
    await signed_in.post(f"{API}/posts/{first}/not-for-me", json={"reason": None})
    news = await _news(signed_in)
    assert (news["total"], news["unseen"]) == (2, 2)
    assert first not in [p["id"] for p in news["posts"]]


async def test_news_before_todays_edition_reads_as_building(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    async with session_scope() as db:  # settings exist, but no edition yet today
        user = await _user()
        db.add(
            LearnSettings(
                user_id=user.id, depth="using", language="en", groups=["data_ai"], topics=[]
            )
        )
    news = await _news(signed_in)
    assert news == {"state": "building", "total": 0, "unseen": 0, "unread": 0, "posts": []}


# ── "Not for me" and Saved ───────────────────────────────────────────────────


async def test_not_for_me_also_unsaves_and_saved_never_lists_dismissed(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    posts = (await _today(signed_in))["posts"]
    first, second = posts[0]["id"], posts[1]["id"]
    for post_id in (first, second):
        await signed_in.put(f"{API}/posts/{post_id}/saved")
    await signed_in.post(f"{API}/posts/{first}/not-for-me", json={"reason": "too_basic"})
    saved = (await signed_in.get(f"{API}/saved")).json()["posts"]
    assert [p["id"] for p in saved] == [second]
    async with session_scope() as db:
        mark = (
            await db.execute(select(LearnUserPost).where(LearnUserPost.post_id == uuid.UUID(first)))
        ).scalar_one()
        assert mark.saved_at is None
        # Even a stray saved flag on a dismissed post stays out of Saved.
        mark.saved_at = mark.added_at
    saved = (await signed_in.get(f"{API}/saved")).json()["posts"]
    assert [p["id"] for p in saved] == [second]


# ── refresh ──────────────────────────────────────────────────────────────────


async def test_refresh_builds_todays_edition_when_there_is_none(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    task = await _refresh(signed_in)
    assert task["kind"] == "learn.refresh"
    assert task["title"] == "Checking for new posts"
    assert task["status"] == "done", task
    assert task["result"] == {"added": 3}
    assert task["link"] == "/daily-read"
    body = await _today(signed_in)
    assert body["state"] == "ready"
    assert len(body["posts"]) == 3
    assert not any(post["big"] for post in body["posts"])


async def test_refresh_adds_new_posts_above_the_morning_set(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    morning = [p["title"] for p in (await _today(signed_in))["posts"]]

    registry.override([_later("Gemini 4 arrives for everyone", "gemini")])
    task = await _refresh(signed_in)
    assert task["result"] == {"added": 1}
    posts = (await _today(signed_in))["posts"]
    assert [p["title"] for p in posts] == ["Gemini 4 arrives for everyone", *morning]
    assert posts[0]["big"] is False
    assert posts[0]["summary"]  # written before it was added

    # Nothing else to show: a second refresh adds nothing.
    again = await _refresh(signed_in)
    assert again["result"] == {"added": 0}


async def test_refresh_adds_at_most_the_limit_best_first(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    await _today(signed_in)
    names = ["gemini", "claude", "llama", "grok", "qwen", "mistral", "kimi"]
    posts = [
        _raw(
            f"https://example.com/{n}",
            f"Claude {n} launches",
            f"feed:{n}",
            text=_words(n, "launch", f"{n}x", "news"),
        )
        for n in names
    ]
    registry.override(
        [FakeLearnSource(f"feed:{n}", [p]) for n, p in zip(names, posts, strict=True)]
    )
    assert (await _refresh(signed_in))["result"] == {"added": 5}
    assert len((await _today(signed_in))["posts"]) == 3 + 5


async def test_refresh_order_is_big_then_later_then_morning(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    morning = [p["title"] for p in (await _today(signed_in))["posts"]]
    registry.override([_later("Claude 6 launches with computer use", "claude")])
    await collect()
    await process_pending()
    assert await tasks.big_updates() == 1
    registry.override([_later("Gemini 4 arrives for everyone", "gemini")])
    assert (await _refresh(signed_in))["result"] == {"added": 1}
    titles = [p["title"] for p in (await _today(signed_in))["posts"]]
    assert titles == [
        "Claude 6 launches with computer use",
        "Gemini 4 arrives for everyone",
        *morning,
    ]


async def test_refresh_skips_collecting_when_it_just_happened(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    source = _later("Gemini 4 arrives for everyone", "gemini")
    registry.override([source])
    await _refresh(signed_in)
    await _refresh(signed_in)
    assert source.fetches == 1  # the second ask came inside the ten minutes

    old = (datetime.now().astimezone() - timedelta(minutes=11)).isoformat()
    await get_redis().set(refresh.COLLECTED_KEY, old)
    await _refresh(signed_in)
    assert source.fetches == 2


async def test_the_hourly_run_takes_the_same_lock_and_sets_the_same_key(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    source = _later("Gemini 4 arrives for everyone", "gemini")
    registry.override([source])
    assert await tasks.collect_and_process() >= 1
    assert await get_redis().get(refresh.COLLECTED_KEY)
    await _refresh(signed_in)
    assert source.fetches == 1  # the refresh saw the hourly run's key

    # A run waits for the one holding the lock, then sees it already collected.
    holder = get_redis().lock(refresh.LOCK_KEY, timeout=30)
    assert await holder.acquire()

    async def finish() -> None:
        await asyncio.sleep(0.3)
        await get_redis().set(refresh.COLLECTED_KEY, datetime.now().astimezone().isoformat())
        await holder.release()

    finisher = asyncio.create_task(finish())
    await refresh.collect_shared(timedelta(minutes=10))
    await finisher
    assert source.fetches == 1


async def test_asking_again_while_one_runs_returns_it_without_counting(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    user = await _user()
    task_id = uuid.uuid4()
    async with session_scope() as db:
        db.add(
            BackgroundTask(
                id=task_id,
                user_id=user.id,
                kind="learn.refresh",
                title="Checking for new posts",
                status=TaskStatus.RUNNING,
                input={},
                link="/daily-read",
            )
        )
    for _ in range(8):
        response = await signed_in.post(f"{API}/refresh")
        assert response.status_code == 202
        assert response.json()["id"] == str(task_id)
    assert await get_redis().get(f"ratelimit:learn-refresh:{user.id}") is None


async def test_refresh_is_limited_to_six_an_hour(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    for _ in range(6):
        assert (await signed_in.post(f"{API}/refresh")).status_code == 202
    blocked = await signed_in.post(f"{API}/refresh")
    assert blocked.status_code == 429
    assert "try again" in blocked.json()["error"]["message"].lower()


async def test_refresh_without_a_cv_or_search_adds_nothing(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    assert done(await signed_in.post(f"{API}/refresh")) == {"added": 0}


async def test_refresh_rebuilds_a_failed_edition(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    await _today(signed_in)
    async with session_scope() as db:
        await db.execute(delete(LearnUserPost))
        await db.execute(update(LearnEdition).values(status="failed", built_at=None))
    assert (await _refresh(signed_in))["result"] == {"added": 3}
    assert (await _today(signed_in))["state"] == "ready"


async def test_refresh_leaves_a_build_in_progress_alone_but_rescues_a_stuck_one(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    await _today(signed_in)
    async with session_scope() as db:
        await db.execute(delete(LearnUserPost))
        await db.execute(
            update(LearnEdition).values(
                status="building", built_at=None, updated_at=datetime.now().astimezone()
            )
        )
    # The morning build is still on it: building it twice would pay twice.
    assert (await _refresh(signed_in))["result"] == {"added": 0}
    async with session_scope() as db:
        assert await db.scalar(select(func.count()).select_from(LearnUserPost)) == 0
        await db.execute(
            update(LearnEdition).values(updated_at=datetime.now().astimezone() - timedelta(hours=1))
        )
    # An hour on, that build died: the refresh builds it.
    assert (await _refresh(signed_in))["result"] == {"added": 3}


async def test_checks_for_one_person_start_one_at_a_time(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # A double-click sends two at once; the second waits for the first, then finds it,
    # instead of both starting work and both counting against the hour.
    await _ready(signed_in)
    user = await _user()
    monkeypatch.setattr(refresh, "START_WAIT_SECONDS", 0.2)
    holder = get_redis().lock(refresh.start_lock_key(user.id), timeout=30)
    assert await holder.acquire()
    busy = await signed_in.post(f"{API}/refresh")
    await holder.release()
    assert busy.status_code == 429
    assert "already checking" in busy.json()["error"]["message"].lower()
    assert await get_redis().get(f"ratelimit:learn-refresh:{user.id}") is None
    async with session_scope() as db:
        assert await db.scalar(select(func.count()).select_from(BackgroundTask)) == 0
    assert (await signed_in.post(f"{API}/refresh")).status_code == 202


async def test_a_busy_or_lost_lock_never_fails_the_work(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _ready(signed_in)
    source = _later("Gemini 4 arrives for everyone", "gemini")
    registry.override([source])
    monkeypatch.setattr(refresh, "LOCK_WAIT_SECONDS", 0.2)

    # Someone else is collecting for too long: give up waiting, they're on it.
    holder = get_redis().lock(refresh.LOCK_KEY, timeout=30)
    assert await holder.acquire()
    assert await refresh.collect_shared() == (0, 0)
    assert source.fetches == 0
    await holder.release()

    # The lock ran out while collecting: the work is done, so that's not a failure.
    real = refresh.collect

    async def outlived() -> Any:
        stats = await real()
        await get_redis().delete(refresh.LOCK_KEY)
        return stats

    monkeypatch.setattr(refresh, "collect", outlived)
    new, _ = await refresh.collect_shared()
    assert new >= 1


async def test_refresh_makes_an_empty_edition_ready_when_it_adds(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    registry.override([])
    await _refresh(signed_in)
    assert (await _today(signed_in))["state"] == "empty"
    registry.override([_later("Gemini 4 arrives for everyone", "gemini")])
    await get_redis().delete(refresh.COLLECTED_KEY)
    assert (await _refresh(signed_in))["result"] == {"added": 1}
    body = await _today(signed_in)
    assert (body["state"], len(body["posts"])) == ("ready", 1)


# ── piece work links ─────────────────────────────────────────────────────────


async def test_piece_work_links_to_the_pieces_own_page(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post_id = await _lora_post(signed_in)
    started = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    assert started.status_code == 202, started.text
    stored = (await signed_in.get("/api/v1/tasks/latest/learn.explainer")).json()
    assert stored["link"] == f"/daily-read/{post_id}/explainer"
    assert stored["status"] == "done"


# ── read aloud ───────────────────────────────────────────────────────────────


async def _first_post(client: httpx.AsyncClient) -> dict[str, Any]:
    await _ready(client)
    await _fill()
    post: dict[str, Any] = (await _today(client))["posts"][0]
    return post


async def _audio_rows() -> int:
    async with session_scope() as db:
        return int(await db.scalar(select(func.count()).select_from(LearnAudio)) or 0)


async def test_post_audio_is_made_once_then_served_from_the_cache(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post = await _first_post(signed_in)
    first = await signed_in.get(f"{API}/posts/{post['id']}/audio")
    assert first.status_code == 200, first.text
    assert first.headers["content-type"] == "audio/mpeg"
    # The browser checks back every time, so a change to how it's read is heard at once...
    assert first.headers["cache-control"] == "private, no-cache"
    tag = first.headers["etag"]
    assert first.content

    spoken = ai.calls_for("learn.audio")
    assert [c.kind for c in spoken] == ["speech"]
    # The summary alone: the title is on the screen, and the summary says what it's about.
    assert spoken[0].messages[0]["input"] == audio.post_text(post["summary"])
    assert post["title"] not in spoken[0].messages[0]["input"]
    # Mentora's warm female voice, at the calmest pace ILMU allows (about 155 a minute).
    assert spoken[0].messages[0]["voice"] == "voice_1"
    assert spoken[0].messages[0]["speed"] == 0.8

    second = await signed_in.get(f"{API}/posts/{post['id']}/audio")
    assert second.content == first.content
    assert second.headers["etag"] == tag
    assert len(ai.calls_for("learn.audio")) == 1
    assert await _audio_rows() == 1

    # ...and a copy it already has isn't sent again.
    kept = await signed_in.get(f"{API}/posts/{post['id']}/audio", headers={"If-None-Match": tag})
    assert kept.status_code == 304
    assert kept.content == b""
    stale = await signed_in.get(
        f"{API}/posts/{post['id']}/audio", headers={"If-None-Match": '"old"'}
    )
    assert stale.status_code == 200
    assert stale.content == first.content


async def test_post_audio_is_shared_between_people_with_the_same_depth_and_language(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post = await _first_post(signed_in)
    await signed_in.get(f"{API}/posts/{post['id']}/audio")
    async with session_scope() as db:
        audio = (await db.execute(select(LearnAudio))).scalar_one()
        assert audio.voice == "voice_1"
        assert audio.post_id == uuid.UUID(post["id"])
        assert audio.key.startswith(f"post:{post['id']}:")


async def test_post_audio_is_not_found_without_the_post_or_a_summary(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post = await _first_post(signed_in)
    assert (await signed_in.get(f"{API}/posts/{uuid.uuid4()}/audio")).status_code == 404
    async with session_scope() as db:
        await db.execute(delete(LearnSummary).where(LearnSummary.post_id == uuid.UUID(post["id"])))
    missing = await signed_in.get(f"{API}/posts/{post['id']}/audio")
    assert missing.status_code == 404
    assert ai.calls_for("learn.audio") == []

    other = (await _today(signed_in))["posts"][1]
    await _second_user(signed_in, "other@example.com")
    assert (await signed_in.get(f"{API}/posts/{other['id']}/audio")).status_code == 404


async def test_new_audio_is_limited_but_cached_audio_is_free(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    first, second = (await _today(signed_in))["posts"][:2]
    assert (await signed_in.get(f"{API}/posts/{first['id']}/audio")).status_code == 200
    user = await _user()
    key = f"learn-audio:{user.id}"
    for _ in range(60):
        await rate_limit.hit(key, limit=60, window_seconds=3600)
    assert (await signed_in.get(f"{API}/posts/{first['id']}/audio")).status_code == 200
    blocked = await signed_in.get(f"{API}/posts/{second['id']}/audio")
    assert blocked.status_code == 429
    assert "audio" in blocked.json()["error"]["message"].lower()
    assert len(ai.calls_for("learn.audio")) == 1


async def test_a_failed_text_to_speech_call_is_a_plain_502_and_is_not_cached(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post = await _first_post(signed_in)

    def broken(messages: list[dict[str, Any]], schema: Any) -> bytes:
        raise UpstreamError("The AI service didn't answer. Please try again shortly.")

    ai.on("learn.audio", broken)
    response = await signed_in.get(f"{API}/posts/{post['id']}/audio")
    assert response.status_code == 502
    assert (
        response.json()["error"]["message"]
        == "The AI service didn't answer. Please try again shortly."
    )
    assert await _audio_rows() == 0
    # A failure costs nothing: it doesn't use up the hour's allowance.
    user = await _user()
    assert await get_redis().get(f"ratelimit:learn-audio:{user.id}") is None


async def test_explainer_audio_reads_the_explainer_and_is_cached(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post_id = await _lora_post(signed_in)
    piece = (
        await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    ).json()
    audio = await signed_in.get(f"{API}/pieces/{piece['id']}/audio")
    assert audio.status_code == 200, audio.text
    assert audio.headers["content-type"] == "audio/mpeg"
    text = ai.calls_for("learn.audio")[0].messages[0]["input"]
    # Read as words: "fine-tune" is said "fine tune". The gist first, the terms last.
    assert text.startswith("What a LoRA adapter is.\n\nLoRA lets you fine tune a small model")
    parts = [
        "LoRA trains small adapters, not the whole model.",
        "Say you're a data scientist who answers support tickets.",
        "With a LoRA adapter, you could tune a small model on your own replies.",
        "You can adapt a model to your team's own writing.",
        "Training needs one GPU.",
    ]
    assert [text.index(part) for part in parts] == sorted(text.index(part) for part in parts)
    assert text.endswith("LoRA: a way to fine tune a model by training small adapters.")
    again = await signed_in.get(f"{API}/pieces/{piece['id']}/audio")
    assert again.content == audio.content
    assert len(ai.calls_for("learn.audio")) == 1
    async with session_scope() as db:
        row = (await db.execute(select(LearnAudio))).scalar_one()
    # The reading and pace are in the key, so changing either makes new audio.
    assert row.key == f"piece:{piece['id']}:{READING}:x0.8"


async def test_piece_audio_is_not_found_for_an_unfinished_or_reported_piece(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post_id = await _lora_post(signed_in)
    explainer = (
        await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    ).json()
    async with session_scope() as db:
        await db.execute(
            update(LearnPiece)
            .where(LearnPiece.id == uuid.UUID(explainer["id"]))
            .values(status="writing")
        )
    assert (await signed_in.get(f"{API}/pieces/{explainer['id']}/audio")).status_code == 404
    async with session_scope() as db:
        await db.execute(
            update(LearnPiece)
            .where(LearnPiece.id == uuid.UUID(explainer["id"]))
            .values(status="ready")
        )
    assert (await signed_in.get(f"{API}/pieces/{uuid.uuid4()}/audio")).status_code == 404
    await signed_in.post(f"{API}/pieces/{explainer['id']}/report", json={"note": None})
    assert (await signed_in.get(f"{API}/pieces/{explainer['id']}/audio")).status_code == 404
    assert ai.calls_for("learn.audio") == []


async def test_piece_audio_is_not_found_once_its_post_is_not_for_me(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post_id = await _lora_post(signed_in)
    explainer = (
        await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    ).json()
    await signed_in.post(f"{API}/posts/{post_id}/not-for-me", json={"reason": None})
    assert (await signed_in.get(f"{API}/pieces/{explainer['id']}/audio")).status_code == 404
    assert ai.calls_for("learn.audio") == []


async def test_audio_goes_with_its_post(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post = await _first_post(signed_in)
    await signed_in.get(f"{API}/posts/{post['id']}/audio")
    assert await _audio_rows() == 1
    async with session_scope() as db:
        await db.execute(delete(LearnUserPost))
        await db.execute(delete(LearnSummary))
        await db.execute(delete(LearnPost).where(LearnPost.id == uuid.UUID(post["id"])))
    assert await _audio_rows() == 0
