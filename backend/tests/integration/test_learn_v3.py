# ruff: noqa: F401, F811  (the fixtures of test_learn are reused by name)
"""Learn v3: per-post read marks, the explainer that explains the post itself, no labs."""

from __future__ import annotations

import uuid
from itertools import chain, repeat
from typing import Any

import httpx
import pytest
from sqlalchemy import delete, select, text, update

from app.ai.fake import FakeAIClient
from app.core.config import get_settings
from app.core.db import session_scope
from app.modules.background import runner
from app.modules.background.handlers import HANDLERS, learn_explainer
from app.modules.background.models import BackgroundTask, TaskStatus
from app.modules.learn import pieces
from app.modules.learn.ai_schemas import ExplainerDraft
from app.modules.learn.models import LearnPiece, LearnPost, LearnUserPost, PieceStatus
from app.modules.learn.reader import Article
from app.modules.learn.sources.base import RawPost
from tests.fakes import FakeLog
from tests.integration.test_learn import (
    API,
    LORA_URL,
    FakeLearnSource,
    FakeWeb,
    _fill,
    _isolated,
    _lora_post,
    _ready,
    _second_user,
    _today,
    _user,
    ai,
    explain,
    sources,
    web,
)

BATCH_URL = "https://batch.dev/lora-explained"
BATCH_TEXT = "The Batch tested LoRA adapters on support replies and liked them. " * 8


async def _news(client: httpx.AsyncClient) -> dict[str, Any]:
    response = await client.get(f"{API}/news")
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


async def _read(client: httpx.AsyncClient, post_id: str) -> httpx.Response:
    return await client.post(f"{API}/posts/{post_id}/read")


async def _explainer(client: httpx.AsyncClient, post_id: str) -> dict[str, Any]:
    started = await client.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    assert started.status_code in (200, 202), started.text
    piece: dict[str, Any] = (await client.get(f"{API}/pieces/{started.json()['id']}")).json()
    return piece


# ── read marks ───────────────────────────────────────────────────────────────


async def test_a_post_is_unread_until_read_then_read_wherever_it_shows(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    posts = (await _today(signed_in))["posts"]
    assert [p["read"] for p in posts] == [False, False, False]
    first = posts[0]["id"]

    for _ in range(2):  # idempotent
        response = await _read(signed_in, first)
        assert response.status_code == 204, response.text
    today = {p["id"]: p["read"] for p in (await _today(signed_in))["posts"]}
    assert today[first] is True
    assert sum(today.values()) == 1

    await signed_in.put(f"{API}/posts/{first}/saved")
    assert [p["read"] for p in (await signed_in.get(f"{API}/saved")).json()["posts"]] == [True]


async def test_reading_again_keeps_the_first_time(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    first = (await _today(signed_in))["posts"][0]["id"]
    await _read(signed_in, first)
    user = await _user()

    async def read_at() -> Any:
        async with session_scope() as db:
            return await db.scalar(
                select(LearnUserPost.read_at).where(
                    LearnUserPost.user_id == user.id, LearnUserPost.post_id == uuid.UUID(first)
                )
            )

    before = await read_at()
    assert before is not None
    await _read(signed_in, first)
    assert await read_at() == before


async def test_only_posts_shown_to_you_can_be_marked_read(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    first = (await _today(signed_in))["posts"][0]["id"]
    await _read(signed_in, first)
    assert (await _read(signed_in, str(uuid.uuid4()))).status_code == 404

    # Someone else can't mark it before it's shown to them, and their mark is their own.
    await _second_user(signed_in, "other@example.com")
    assert (await _read(signed_in, first)).status_code == 404
    await _ready(signed_in)
    theirs = (await _today(signed_in))["posts"]
    assert first in [p["id"] for p in theirs]
    assert all(p["read"] is False for p in theirs)


async def test_news_counts_what_is_still_unread_today(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    assert (await _news(signed_in))["unread"] == 0  # no settings yet
    await _ready(signed_in)
    await _fill()
    first, second, _ = [p["id"] for p in (await _today(signed_in))["posts"]]
    assert ((await _news(signed_in))["total"], (await _news(signed_in))["unread"]) == (3, 3)

    await _read(signed_in, first)
    news = await _news(signed_in)
    assert (news["total"], news["unread"]) == (3, 2)
    assert [p["read"] for p in news["posts"] if p["id"] == first] == [True]
    # A post put aside isn't waiting to be read.
    await signed_in.post(f"{API}/posts/{second}/not-for-me", json={"reason": None})
    assert ((await _news(signed_in))["total"], (await _news(signed_in))["unread"]) == (2, 1)


async def test_each_post_says_what_kind_of_source_it_came_from(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    kinds = {p["title"]: p["source_kind"] for p in (await _today(signed_in))["posts"]}
    assert kinds == {
        "OpenAI ships GPT-6 agents API": "feed",
        "Fine-tuning small models with LoRA": "hn",
        "A reasoning benchmark": "arxiv",
    }


async def test_each_post_says_whether_it_comes_from_the_official_source(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    """The page tells a company's own blog from a site reporting on it."""
    await _ready(signed_in)
    await _fill()
    official = {p["title"]: p["official"] for p in (await _today(signed_in))["posts"]}
    assert official == {
        "OpenAI ships GPT-6 agents API": True,
        "Fine-tuning small models with LoRA": False,
        "A reasoning benchmark": True,
    }


# ── the explainer ────────────────────────────────────────────────────────────


async def test_the_explainer_reads_the_whole_post_up_to_the_limit(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post_id = await _lora_post(signed_in)
    limit = get_settings().learn_text_max_chars
    filler = "LoRA adapters are small. " * 400
    late = "Rank sixteen works best for replies."  # past the old 6,000-character cut
    text = f"{filler[:7_000]} {late} {filler}"[: limit + 500] + " Never read past the limit."
    async with session_scope() as db:
        await db.execute(
            update(LearnPost).where(LearnPost.id == uuid.UUID(post_id)).values(text=text)
        )

    piece = await _explainer(signed_in, post_id)
    assert piece["status"] == "ready", piece
    prompt = ai.calls_for("learn.explainer")[0].messages[1]["content"]
    assert late in prompt
    assert "Never read past the limit." not in prompt


async def test_the_explainer_also_reads_other_reports_of_the_story(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post_id = await _lora_post(signed_in)
    web.pages[BATCH_URL] = Article(text=BATCH_TEXT)
    web.pages["https://thin.dev/lora"] = Article(text="Too short to learn from.")
    others = [
        {"name": "Hacker News discussion", "url": "https://news.ycombinator.com/item?id=9"},
        {"name": "Thin", "url": "https://thin.dev/lora"},
        {"name": "The Batch", "url": BATCH_URL},
        {"name": "Gone", "url": "https://gone.dev/lora"},
    ]
    async with session_scope() as db:
        await db.execute(
            update(LearnPost).where(LearnPost.id == uuid.UUID(post_id)).values(other_sources=others)
        )

    piece = await _explainer(signed_in, post_id)
    assert piece["status"] == "ready", piece
    # The other report is a cited source; a discussion thread is never read as one.
    assert piece["sources"] == [
        {"name": "Hn", "url": LORA_URL},
        {"name": "The Batch", "url": BATCH_URL},
    ]
    assert "https://news.ycombinator.com/item?id=9" not in web.asked
    prompt = ai.calls_for("learn.explainer")[0].messages[1]["content"]
    assert f"[2] The Batch ({BATCH_URL})\nThe Batch tested LoRA adapters" in prompt
    judged = ai.calls_for("learn.judge")[0].messages[1]["content"]
    assert "The Batch tested LoRA adapters" in judged


async def test_an_example_that_loses_a_part_is_written_once_more(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    afters = chain(
        ["Everyone should switch today."], repeat("With LoRA, you could tune it on replies.")
    )

    def explain_twice(messages: list[dict[str, Any]], schema: Any) -> ExplainerDraft:
        draft = explain(messages, schema)
        example = draft.example.model_copy(update={"after": next(afters)})
        return draft.model_copy(update={"example": example})

    ai.on("learn.explainer", explain_twice)
    post_id = await _lora_post(signed_in)
    piece = await _explainer(signed_in, post_id)
    assert piece["status"] == "ready", piece
    assert piece["content"]["example"]["after"] == "With LoRA, you could tune it on replies."
    second = ai.calls_for("learn.explainer")[1].messages[-1]["content"]
    assert "The example needs its after" in second


async def test_the_explainer_is_the_only_piece_left(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post_id = await _lora_post(signed_in)
    lab = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "lab"})
    assert lab.status_code == 422
    assert "learn.lab" not in HANDLERS
    assert ai.calls_for("learn.lab") == []


async def test_an_explainer_can_be_asked_for_without_naming_its_kind(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    post_id = await _lora_post(signed_in)
    unnamed = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={})
    assert unnamed.status_code in (200, 202), unnamed.text
    assert unnamed.json()["kind"] == "explainer"
    no_body = await signed_in.post(f"{API}/posts/{post_id}/pieces")
    assert no_body.status_code in (200, 202), no_body.text
    assert no_body.json()["id"] == unnamed.json()["id"]


# ── a piece that is gone ─────────────────────────────────────────────────────


async def _stage(text: str) -> None:
    return None


async def test_writing_a_piece_that_is_gone_is_logged_not_a_crash(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    log = FakeLog()
    monkeypatch.setattr(pieces, "log", log)
    await pieces.write(uuid.uuid4(), uuid.uuid4(), _stage)
    assert log.events() == ["learn_piece_missing"]


async def test_a_piece_deleted_while_it_is_written_ends_quietly(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """As when a migration clears stored explainers while the old worker writes one."""
    post_id = uuid.UUID(await _lora_post(signed_in))
    user = await _user()
    async with session_scope() as db:
        piece = LearnPiece(
            post_id=post_id,
            kind="explainer",
            group_key="data_ai",
            depth="building",
            language="en",
            status=PieceStatus.WRITING,
            title="LoRA",
            minutes=5,
            sources=[],
            created_by=user.id,
        )
        db.add(piece)
        await db.flush()
        piece_id = piece.id
    log = FakeLog()
    monkeypatch.setattr(pieces, "log", log)
    write = pieces.write_explainer

    async def deleted_meanwhile(piece: Any, *args: Any) -> pieces.Written:
        written = await write(piece, *args)
        async with session_scope() as db:
            await db.execute(delete(LearnPiece).where(LearnPiece.id == piece.id))
        return written

    monkeypatch.setattr(pieces, "write_explainer", deleted_meanwhile)
    async with session_scope() as db:
        outcome = await learn_explainer(db, user, {"piece_id": str(piece_id)}, _stage)
    assert outcome.link == "/daily-read"
    assert log.events() == ["learn_piece_gone"]


async def test_queued_work_of_a_retired_kind_fails_with_a_plain_reason(
    signed_in: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A lab queued before the labs were removed: the new worker has no handler for it."""
    log = FakeLog()
    monkeypatch.setattr(runner, "log", log)
    user = await _user()
    async with session_scope() as db:
        task = BackgroundTask(
            user_id=user.id, kind="learn.lab", title="Lab", input={"piece_id": str(uuid.uuid4())}
        )
        db.add(task)
        await db.flush()
        task_id = task.id
    await runner.run(task_id)
    async with session_scope() as db:
        stored = await db.get(BackgroundTask, task_id)
    assert stored is not None
    assert stored.status == TaskStatus.FAILED
    assert stored.error == runner.RETIRED_KIND
    assert log.events() == ["background_task_retired_kind"]


# ── doc links are gone ───────────────────────────────────────────────────────


async def test_posts_no_longer_keep_doc_links() -> None:
    async with session_scope() as db:
        found = await db.scalar(
            text(
                "SELECT count(*) FROM information_schema.columns "
                "WHERE table_name = 'learn_posts' AND column_name = 'links'"
            )
        )
    assert found == 0
    assert "links" not in RawPost.__dataclass_fields__
