"""Learn end to end: fake sources, a fake web and a fake AI; no network."""

from __future__ import annotations

import re
import uuid
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

import httpx
import pytest
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncConnection

from app.ai.fake import FakeAIClient
from app.ai.models import AiRun
from app.core.clock import local_today, utcnow
from app.core.config import get_settings
from app.core.db import session_scope
from app.modules.auth.models import User
from app.modules.learn import edition, tasks
from app.modules.learn.ai_schemas import (
    Assessment,
    ExplainerDraft,
    LabDraft,
    SettingsGuess,
    StepDraft,
    SummaryDraft,
    ToolDraft,
    Unsupported,
    Verdict,
)
from app.modules.learn.collect import collect
from app.modules.learn.models import (
    EditionStatus,
    LearnEdition,
    LearnPieceReport,
    LearnPost,
    LearnSettings,
    LearnUserPost,
    PostStatus,
)
from app.modules.learn.preferences import background_for, ensure
from app.modules.learn.process import process_pending
from app.modules.learn.reader import Article, set_reader
from app.modules.learn.repository import LearnRepository
from app.modules.learn.sources import registry
from app.modules.learn.sources.base import LearnSourceError, RawPost
from app.modules.notifications.models import Notification
from app.modules.profile.document import draft_to_document
from app.modules.sources.models import SourceRun
from app.scripts import learn_now
from tests.factories import sample_draft

API = "/api/v1/learn"
OPENAI_URL = "https://openai.com/index/gpt-6-agents"
LORA_URL = "https://huggingface.co/blog/lora-small-models"
DOCS_URL = "https://huggingface.co/docs/peft/quickstart"


def _words(*topic: str) -> str:
    """Long text built from words of its own, so fake embeddings tell posts apart."""
    sentence = " ".join(topic)
    return (f"{sentence}. " * 40).strip()


GPT6_TEXT = "OpenAI released GPT-6 with an agents API on Monday. " + _words(
    "agents", "orchestration", "toolcalls", "developers", "release", "openai"
)
LORA_TEXT = "LoRA lets you fine-tune a small model on one GPU. Load the base model first. " + (
    _words("lora", "adapters", "finetuning", "gpu", "peft", "rank", "matrices")
)
NURSE_TEXT = _words("wards", "scribes", "handover", "nurses", "hospital", "charting")
TOOLS_TEXT = _words("listicle", "tools", "ranking", "top", "ten", "must", "try")
PAPER_TEXT = _words("benchmark", "reasoning", "chainofthought", "evaluation", "arxiv", "paper")
DOCS_TEXT = "Install PEFT with pip install peft. Create a LoraConfig and wrap the model. " * 6


class FakeLearnSource:
    def __init__(self, key: str, posts: list[RawPost], error: str | None = None) -> None:
        self.key = key
        self.label = key
        self.posts = posts
        self.error = error

    async def fetch(self, now: datetime) -> list[RawPost]:
        if self.error:
            raise LearnSourceError(self.error)
        return list(self.posts)


@dataclass
class FakeWeb:
    pages: dict[str, Article] = field(default_factory=dict)
    asked: list[str] = field(default_factory=list)

    async def read(self, url: str, *, plain: bool = False) -> Article | None:
        self.asked.append(url)
        return self.pages.get(url)


def _raw(url: str, title: str, key: str, **extra: Any) -> RawPost:
    values: dict[str, Any] = {
        "source_name": key.split(":")[-1].title(),
        "source_kind": "feed",
        "published_at": utcnow() - timedelta(hours=3),
    }
    return RawPost(url=url, title=title, source_key=key, **{**values, **extra})


def first_posts() -> list[FakeLearnSource]:
    now = utcnow()
    return [
        FakeLearnSource(
            "feed:openai",
            [
                _raw(
                    OPENAI_URL,
                    "OpenAI ships GPT-6 agents API",
                    "feed:openai",
                    official=True,
                    source_name="OpenAI",
                    text=GPT6_TEXT,
                ),
                _raw(
                    "https://openai.com/index/old-news",
                    "An old announcement",
                    "feed:openai",
                    published_at=now - timedelta(days=12),
                    text=GPT6_TEXT,
                ),
            ],
        ),
        FakeLearnSource(
            "feed:verge",
            [
                _raw(
                    "https://theverge.com/gpt6", "GPT-6 agents API shipped by OpenAI", "feed:verge"
                ),
                _raw(
                    "https://nurse.dev/scribes",
                    "Hospital nurses trial AI scribes",
                    "feed:verge",
                    text=NURSE_TEXT,
                ),
                _raw(
                    "https://tools.dev/ten",
                    "Ten AI tools you must try",
                    "feed:verge",
                    text=TOOLS_TEXT,
                ),
                _raw(
                    "https://empty.dev/a",
                    "An AI post with nothing to read",
                    "feed:verge",
                    excerpt="Too short.",
                ),
            ],
        ),
        FakeLearnSource(
            "hn",
            [
                _raw(
                    f"{OPENAI_URL}?utm_source=hn",
                    "GPT-6 agents are here",
                    "hn",
                    source_kind="hn",
                    extra_sources=(
                        ("Hacker News discussion", "https://news.ycombinator.com/item?id=1"),
                    ),
                ),
                _raw(
                    LORA_URL,
                    "Fine-tuning small models with LoRA",
                    "hn",
                    source_kind="hn",
                    excerpt="A guide.",
                ),
            ],
        ),
        FakeLearnSource(
            "arxiv",
            [
                _raw(
                    "https://arxiv.org/abs/2612.00001",
                    "A reasoning benchmark",
                    "arxiv",
                    source_kind="arxiv",
                    official=True,
                    text=PAPER_TEXT,
                ),
            ],
        ),
        FakeLearnSource("feed:broken", [], error="answered 503"),
    ]


def assess(messages: list[dict[str, Any]], schema: Any) -> Assessment:
    title = messages[1]["content"].split("\n", 1)[0]
    base: dict[str, Any] = {
        "learnable": True,
        "quality": "ok",
        "label": "worth_learning",
        "label_reason": "Useful.",
        "groups": ["data_ai"],
        "for_everyone": False,
        "depth": "building",
        "big_score": 30,
        "topics": [],
    }
    if "GPT-6" in title:
        base |= {
            "label": "just_released",
            "groups": ["data_ai", "software_engineering", "made_up"],
            "for_everyone": True,
            "depth": "using",
            "big_score": 140,
            "topics": ["OpenAI", "Agents"],
        }
    elif "LoRA" in title:
        base |= {"topics": ["Fine-tuning", "Python"]}
    elif "nurses" in title:
        base |= {"groups": ["nursing"], "depth": "new"}
    elif "Ten AI tools" in title:
        base |= {"quality": "listicle"}
    elif "Gemini" in title or "Claude" in title or "Llama" in title:
        base |= {"label": "just_released", "big_score": 95, "for_everyone": True}
    elif "benchmark" in title:
        base |= {"label": "cutting_edge", "depth": "new"}
    return Assessment(**base)


def summarise(messages: list[dict[str, Any]], schema: Any) -> SummaryDraft:
    source = messages[1]["content"].split("\n\n", 1)[1]
    first = source.split(". ")[0] + "."
    return SummaryDraft(sentences=[first, "It is already used by 12,345 teams."])


def settings_guess(messages: list[dict[str, Any]], schema: Any) -> SettingsGuess:
    return SettingsGuess(
        wanted_group="data_ai",
        current_group="software_engineering",
        depth="building",
        topics=["Python", "RAG"],
    )


def explain(messages: list[dict[str, Any]], schema: Any) -> ExplainerDraft:
    return ExplainerDraft(
        title="What a LoRA adapter is",
        what_it_is="LoRA lets you fine-tune a small model on one GPU.",
        # One flagged sentence: the judge checks each sentence, so only it goes.
        why_it_matters="Everyone should switch today. You can adapt a model to your team's "
        "own writing.",
        example="A data scientist could adapt a model to their company's tickets.",
        key_points=[
            "Load the base model first.",
            "Adapters are small files.",
            "It costs RM 500 a month.",
            "Training needs one GPU.",
            "Everyone should switch today.",
        ],
    )


def judge(messages: list[dict[str, Any]], schema: Any) -> Verdict:
    items = messages[1]["content"].split("Items:\n", 1)[1]
    flagged = [
        Unsupported(index=int(m.group(1)), reason="not in the source")
        for m in re.finditer(r"(?m)^(\d+)\. Everyone should", items)
    ]
    # Exercise material the reader makes up is named, but it isn't a claim about the post.
    flagged += [
        Unsupported(index=int(m.group(1)), reason="file name not in source", about="exercise")
        for m in re.finditer(r"(?m)^(\d+)\. .*`notes\.md`", items)
    ]
    return Verdict(unsupported=flagged)


def lab(messages: list[dict[str, Any]], schema: Any) -> LabDraft:
    return LabDraft(
        title="Fine-tune a small model with LoRA",
        goal="Adapt a small model to your own examples with a LoRA adapter.",
        you_need=[
            ToolDraft(tool="PEFT", cost="free", sources=[2]),
            ToolDraft(tool="Colab Pro", cost="paid", sources=[]),
        ],
        steps=[
            StepDraft(
                title="Install PEFT", detail="Install it.", code="pip install peft", sources=[2]
            ),
            StepDraft(
                title="Load the base model", detail="Load the base model first.", sources=[1]
            ),
            StepDraft(
                title="Wrap the model",
                detail="Create a LoraConfig and wrap the model.",
                sources=[2],
            ),
            StepDraft(title="Train", detail="Train for 300 steps.", sources=[1]),
            StepDraft(
                title="Compare", detail="Compare the adapter with the base model.", sources=[1, 2]
            ),
            StepDraft(
                title="Share", detail="Write what you found in `notes.md` and share it.", sources=[]
            ),
        ],
        check=[
            "The adapter file exists.",
            "Answers use your style.",
            "The base model is unchanged.",
        ],
        interview="Explain why you used an adapter instead of full fine-tuning.",
    )


@pytest.fixture(autouse=True)
def _isolated(connection: AsyncConnection) -> None:
    """Every test here runs in the rolled-back test transaction, even without a client."""


@pytest.fixture
def web() -> Iterator[FakeWeb]:
    fake = FakeWeb()
    fake.pages[LORA_URL] = Article(
        text=LORA_TEXT, links=[{"url": DOCS_URL, "text": "PEFT quickstart"}]
    )
    fake.pages[DOCS_URL] = Article(text=DOCS_TEXT)
    set_reader(fake)
    yield fake
    set_reader(None)


@pytest.fixture
def sources() -> Iterator[list[FakeLearnSource]]:
    found = first_posts()
    registry.override(list(found))
    yield found
    registry.override(None)


@pytest.fixture
def ai(fake_ai: FakeAIClient) -> FakeAIClient:
    return (
        fake_ai.on("learn.assess", assess)
        .on("learn.summary", summarise)
        .on("learn.settings", settings_guess)
        .on("learn.explainer", explain)
        .on("learn.judge", judge)
        .on("learn.lab", lab)
    )


async def _ready(client: httpx.AsyncClient, roles: list[str] | None = None) -> None:
    document = draft_to_document(sample_draft()).model_dump(mode="json")
    saved = await client.put("/api/v1/profile", json={"document": document, "version": 0})
    assert saved.status_code == 200, saved.text
    settings = {"roles": roles or ["AI Engineer"], "anywhere": True, "min_fit": 60}
    radar = await client.put("/api/v1/radar", json={"settings": settings, "version": 0})
    assert radar.status_code == 200, radar.text


async def _user(email: str = "aina@example.com") -> User:
    async with session_scope() as db:
        user = (await db.execute(select(User).where(User.email == email))).scalar_one()
        db.expunge(user)
        return user


async def _fill() -> None:
    stats = await collect()
    assert stats.failed == 1
    assert stats.errors == {"feed:broken": "answered 503"}
    await process_pending()


async def _today(client: httpx.AsyncClient) -> dict[str, Any]:
    response = await client.get(f"{API}/today")
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


async def _second_user(client: httpx.AsyncClient, email: str) -> None:
    client.cookies.clear()
    registered = await client.post(
        "/api/v1/auth/register",
        json={"name": "Second Person", "email": email, "password": "correct-horse-2"},
    )
    assert registered.status_code == 201, registered.text


# ── the pipeline ─────────────────────────────────────────────────────────────


async def test_collect_dedupes_and_records_runs(
    sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    stats = await collect()
    assert stats.sources == 5
    assert stats.failed == 1
    assert stats.skipped_old == 1  # 12 days old
    assert stats.merged == 1  # The Verge tells OpenAI's story
    async with session_scope() as db:
        posts = {p.title: p for p in (await db.execute(select(LearnPost))).scalars()}
        runs = (await db.execute(select(SourceRun).where(SourceRun.kind == "learn"))).scalars()
        statuses = {run.source: run.status for run in runs}
    assert set(posts) == {
        "OpenAI ships GPT-6 agents API",
        "Hospital nurses trial AI scribes",
        "Ten AI tools you must try",
        "An AI post with nothing to read",
        "Fine-tuning small models with LoRA",
        "A reasoning benchmark",
    }
    gpt6 = posts["OpenAI ships GPT-6 agents API"]
    assert gpt6.official
    assert gpt6.url == OPENAI_URL
    assert [o["name"] for o in gpt6.other_sources] == ["Verge", "Hacker News discussion"]
    assert statuses["learn.feed:broken"] == "failed"
    assert statuses["learn.hn"] == "ok"

    # Running again finds nothing new.
    again = await collect()
    assert again.new == 0


async def test_processing_reads_assesses_and_drops(
    sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await collect()
    stats = await process_pending()
    assert stats.claimed == 6
    assert stats.ready == 4
    assert stats.dropped == 2
    async with session_scope() as db:
        posts = {p.title: p for p in (await db.execute(select(LearnPost))).scalars()}
    assert posts["Ten AI tools you must try"].drop_reason == "listicle"
    assert posts["An AI post with nothing to read"].drop_reason == "no_text"
    gpt6 = posts["OpenAI ships GPT-6 agents API"]
    assert gpt6.groups == ["data_ai", "software_engineering"]  # unknown keys are dropped
    assert gpt6.big_score == 100
    assert gpt6.embedding is not None
    assert posts["A reasoning benchmark"].depth == "building"  # papers are for builders
    lora = posts["Fine-tuning small models with LoRA"]
    assert lora.text == LORA_TEXT  # read from the page
    assert lora.links == [{"url": DOCS_URL, "text": "PEFT quickstart"}]
    assert web.asked.count(OPENAI_URL) == 0  # its own text was long enough
    # The shared AI work runs on the system account.
    assert {c.purpose for c in ai.calls} >= {"learn.assess", "learn.embed"}


async def test_processing_stops_at_the_shared_budget(
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await collect()
    monkeypatch.setattr(get_settings(), "learn_ai_daily_tokens", 100)
    async with session_scope() as db:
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
    stats = await process_pending()
    assert stats.stopped_for_budget
    assert stats.ready == 0
    async with session_scope() as db:
        waiting = (
            await db.execute(select(LearnPost.status).where(LearnPost.status == PostStatus.NEW))
        ).all()
    assert len(waiting) >= 5  # everything waits for tomorrow's budget


async def test_ai_failures_retry_then_give_up(
    sources: list[FakeLearnSource], web: FakeWeb, fake_ai: FakeAIClient
) -> None:
    await collect()  # no assess handler: every AI call fails
    for _ in range(3):
        await process_pending()
    async with session_scope() as db:
        statuses = {
            p.title: (p.status, p.attempts) for p in (await db.execute(select(LearnPost))).scalars()
        }
    assert statuses["Fine-tuning small models with LoRA"] == (PostStatus.FAILED, 3)


# ── today's edition ──────────────────────────────────────────────────────────


async def test_needs_setup_without_a_cv_or_search(signed_in: httpx.AsyncClient) -> None:
    body = await _today(signed_in)
    assert body["state"] == "needs_setup"
    assert body["posts"] == []
    assert body["date"] is None
    assert body["settings"]["has_profile"] is False
    response = await signed_in.put(f"{API}/settings", json={"depth": "new"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "needs_setup"


async def test_todays_edition_end_to_end(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    await _ready(signed_in)
    await _fill()

    body = await _today(signed_in)
    assert body["state"] == "ready", body
    user = await _user()
    assert body["date"] == local_today(user.timezone).isoformat()
    assert body["picked_for"] == "a Senior AI Engineer who builds with AI"
    settings = body["settings"]
    assert [g["key"] for g in settings["groups"]] == ["data_ai", "software_engineering"]
    assert settings["groups_guessed"]
    assert settings["depth"] == "building"
    assert settings["has_profile"] is True
    assert settings["language"] == "en"

    titles = [post["title"] for post in body["posts"]]
    assert set(titles) == {
        "OpenAI ships GPT-6 agents API",
        "Fine-tuning small models with LoRA",
        "A reasoning benchmark",
    }
    gpt6 = next(p for p in body["posts"] if p["title"].startswith("OpenAI"))
    assert gpt6["label"] == "just_released"
    assert gpt6["big"] is False
    assert gpt6["summary"] == "OpenAI released GPT-6 with an agents API on Monday."
    assert [s["name"] for s in gpt6["other_sources"]] == ["Verge", "Hacker News discussion"]
    lora = next(p for p in body["posts"] if "LoRA" in p["title"])
    assert lora["why"] == "Because you follow Python"
    upcoming = datetime.fromisoformat(body["next_edition_at"].replace("Z", "+00:00"))
    assert upcoming > utcnow()

    # Visiting again doesn't rebuild.
    assert (await _today(signed_in))["posts"] == body["posts"]
    summaries = len(ai.calls_for("learn.summary"))
    assert summaries == 3

    # A new edition never repeats a post.
    async with session_scope() as db:
        tomorrow = await LearnRepository(db).start_edition(
            user.id, local_today(user.timezone) + timedelta(days=1), "building", "en"
        )
    assert tomorrow is not None
    await edition.build(tomorrow)
    async with session_scope() as db:
        built = await db.get(LearnEdition, tomorrow)
        assert built is not None
        assert built.status == EditionStatus.EMPTY


async def test_save_unsave_and_not_for_me(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    await _ready(signed_in)
    await _fill()
    posts = (await _today(signed_in))["posts"]
    first, second = posts[0]["id"], posts[1]["id"]

    for _ in range(2):  # idempotent
        assert (await signed_in.put(f"{API}/posts/{first}/saved")).status_code == 204
    saved = (await signed_in.get(f"{API}/saved")).json()["posts"]
    assert [p["id"] for p in saved] == [first]
    assert saved[0]["saved"] is True
    for _ in range(2):
        assert (await signed_in.delete(f"{API}/posts/{first}/saved")).status_code == 204
    assert (await signed_in.get(f"{API}/saved")).json()["posts"] == []
    unknown = await signed_in.put(f"{API}/posts/{uuid.uuid4()}/saved")
    assert unknown.status_code == 404

    gone = await signed_in.post(f"{API}/posts/{second}/not-for-me", json={"reason": "too_basic"})
    assert gone.status_code == 204
    assert second not in [p["id"] for p in (await _today(signed_in))["posts"]]
    bad = await signed_in.post(f"{API}/posts/{first}/not-for-me", json={"reason": "meh"})
    assert bad.status_code == 422


async def test_settings_and_groups(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    ai.on(
        "learn.settings",
        lambda messages, schema: SettingsGuess(
            wanted_group="nursing", current_group="data_ai", depth="using"
        ),
    )
    await _ready(signed_in, roles=["Staff Nurse"])
    groups = (await signed_in.get(f"{API}/groups")).json()
    assert len(groups) >= 40
    assert {"key": "nursing", "label": "Nursing"} in groups

    before = (await _today(signed_in))["settings"]
    assert before["groups"][0]["key"] == "nursing"  # the job they want comes first

    for wrong in (["nope"], ["nursing", "legal", "hr"], []):
        response = await signed_in.put(f"{API}/settings", json={"groups": wrong})
        assert response.status_code == 422, wrong
    changed = await signed_in.put(
        f"{API}/settings",
        json={
            "depth": "new",
            "groups": ["legal", "legal"],
            "topics": [" Excel ", "excel", "SQL"],
            "language": "ms",
        },
    )
    assert changed.status_code == 200, changed.text
    out = changed.json()
    assert out["depth"] == "new"
    assert out["depth_guessed"] is False
    assert out["groups"] == [{"key": "legal", "label": out["groups"][0]["label"]}]
    assert out["groups_guessed"] is False
    assert out["topics"] == ["Excel", "SQL"]
    assert out["language"] == "ms"


async def test_failed_and_stale_editions_rebuild(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _ready(signed_in)
    await _fill()

    async def broken(edition_id: uuid.UUID) -> None:
        raise RuntimeError("database went away")

    monkeypatch.setattr(edition, "_build", broken)
    body = await _today(signed_in)
    assert body["state"] == "building"
    assert body["posts"] == []  # retried on a later visit
    user = await _user()
    async with session_scope() as db:
        row = (
            await db.execute(select(LearnEdition).where(LearnEdition.user_id == user.id))
        ).scalar_one()
        assert row.status == EditionStatus.FAILED
        assert "went away" in (row.error or "")
        row.updated_at = utcnow() - timedelta(hours=1)
    monkeypatch.undo()
    again = await _today(signed_in)
    assert again["state"] == "ready"
    assert len(again["posts"]) == 3


async def test_dispatch_builds_editions_at_the_persons_morning(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    await _ready(signed_in)
    await _fill()
    user = await _user()
    # Settings are made on first use; pretend this person's morning has come.
    async with session_scope() as db:
        found = await db.get(User, user.id)
        assert found is not None
        await ensure(db, found, await background_for(db, found))
        await db.execute(
            update(LearnSettings)
            .where(LearnSettings.user_id == user.id)
            .values(next_edition_at=utcnow() - timedelta(minutes=1))
        )
    assert await tasks.dispatch_due() == 1
    assert await tasks.dispatch_due() == 0  # the clock moved on
    async with session_scope() as db:
        settings = await db.get(LearnSettings, user.id)
        built = (
            await db.execute(select(LearnEdition).where(LearnEdition.user_id == user.id))
        ).scalar_one()
    assert settings is not None
    assert settings.next_edition_at is not None
    assert settings.next_edition_at > utcnow()
    assert built.status == EditionStatus.READY


async def test_big_updates_ring_the_bell_at_most_twice_a_day(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    await _ready(signed_in)
    await _fill()
    await _today(signed_in)

    big = [
        ("https://blog.google/gemini-4", "Gemini 4 arrives for everyone", "gemini"),
        ("https://anthropic.com/claude-6", "Claude 6 launches with computer use", "claude"),
        ("https://ai.meta.com/llama-5", "Llama 5 open weights released", "llama"),
    ]
    for url, title, word in big:
        registry.override(
            [
                FakeLearnSource(
                    "feed:big",
                    [_raw(url, title, "feed:big", text=_words(word, "launch", f"{word}x", "news"))],
                )
            ]
        )
        await collect()
        await process_pending()
        await tasks.big_updates()

    body = await _today(signed_in)
    bigs = [p["title"] for p in body["posts"] if p["big"]]
    assert bigs == ["Claude 6 launches with computer use", "Gemini 4 arrives for everyone"]
    assert body["posts"][0]["big"] is True  # big updates lead the edition
    async with session_scope() as db:
        notes = (
            (await db.execute(select(Notification).where(Notification.kind == "learn.big_update")))
            .scalars()
            .all()
        )
    assert sorted(n.title for n in notes) == sorted(bigs)
    assert {n.link for n in notes} == {"/learn"}


async def test_old_unsaved_posts_are_cleared(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    await _ready(signed_in)
    await _fill()
    posts = (await _today(signed_in))["posts"]
    await signed_in.put(f"{API}/posts/{posts[0]['id']}/saved")
    async with session_scope() as db:
        await db.execute(update(LearnPost).values(found_at=utcnow() - timedelta(days=20)))
    removed = await tasks.clear_old()
    assert removed == 5
    saved = (await signed_in.get(f"{API}/saved")).json()["posts"]
    assert [p["id"] for p in saved] == [posts[0]["id"]]


# ── explainers and labs ─────────────────────────────────────────────────────


async def _lora_post(client: httpx.AsyncClient) -> str:
    await _ready(client)
    await _fill()
    posts = (await _today(client))["posts"]
    return str(next(p["id"] for p in posts if "LoRA" in p["title"]))


async def test_explainer_is_written_checked_shared_and_reportable(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    post_id = await _lora_post(signed_in)
    started = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    assert started.status_code == 202, started.text
    piece_id = started.json()["id"]

    piece = (await signed_in.get(f"{API}/pieces/{piece_id}")).json()
    assert piece["status"] == "ready", piece
    assert piece["title"] == "What a LoRA adapter is"
    assert piece["minutes"] == 5
    assert piece["group_label"] == "Data science and AI"
    assert piece["depth"] == "building"
    content = piece["content"]
    assert content["what_it_is"] == "LoRA lets you fine-tune a small model on one GPU."
    assert content["why_it_matters"] == "You can adapt a model to your team's own writing."
    # RM 500 isn't in the source and the judge flagged "Everyone should switch".
    assert content["key_points"] == [
        "Load the base model first.",
        "Adapters are small files.",
        "Training needs one GPU.",
    ]
    assert content["example"]["field"] == "Data science and AI"
    assert piece["sources"] == [{"name": "Hn", "url": LORA_URL}]
    assert piece["checked_on"] == utcnow().date().isoformat()

    # The second ask is the shared copy, at once.
    again = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    assert again.status_code == 200
    assert again.json()["id"] == piece_id
    assert len(ai.calls_for("learn.explainer")) == 1

    reported = await signed_in.post(
        f"{API}/pieces/{piece_id}/report", json={"note": " Wrong  GPU "}
    )
    assert reported.status_code == 204
    assert (await signed_in.get(f"{API}/pieces/{piece_id}")).status_code == 404
    blocked = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    assert blocked.status_code == 409
    async with session_scope() as db:
        report = (await db.execute(select(LearnPieceReport))).scalar_one()
    assert report.note == "Wrong GPU"

    # Someone who was never shown the post can't open its pieces.
    await _second_user(signed_in, "other@example.com")
    assert (await signed_in.get(f"{API}/pieces/{piece_id}")).status_code == 404
    other = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    assert other.status_code == 404


async def test_a_draft_that_fails_the_check_is_written_once_more_with_the_reasons(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    drafts = iter(["Everyone should switch today.", "LoRA trains a small adapter."])

    def explain_twice(messages: list[dict[str, Any]], schema: Any) -> ExplainerDraft:
        return explain(messages, schema).model_copy(update={"what_it_is": next(drafts)})

    ai.on("learn.explainer", explain_twice)
    post_id = await _lora_post(signed_in)
    started = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    piece = (await signed_in.get(f"{API}/pieces/{started.json()['id']}")).json()

    assert piece["status"] == "ready", piece
    assert piece["content"]["what_it_is"] == "LoRA trains a small adapter."
    first, second = ai.calls_for("learn.explainer")
    assert "not in the source" not in first.messages[-1]["content"]
    assert "Everyone should switch today." in second.messages[-1]["content"]
    assert "not in the source" in second.messages[-1]["content"]


async def test_lab_cites_official_docs_and_leaves_out_unsupported_steps(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    post_id = await _lora_post(signed_in)
    started = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "lab"})
    assert started.status_code == 202, started.text
    piece = (await signed_in.get(f"{API}/pieces/{started.json()['id']}")).json()
    assert piece["status"] == "ready", piece
    assert piece["minutes"] == 30
    content = piece["content"]
    assert [s["title"] for s in content["steps"]] == [
        "Install PEFT",
        "Load the base model",
        "Wrap the model",
        "Compare",
        "Share",  # cites nothing, so it was checked against every source, and passed
    ]
    assert content["steps"][0]["code"] == "pip install peft"
    assert [t["tool"] for t in content["you_need"]] == ["PEFT"]
    assert [s["url"] for s in piece["sources"]] == [LORA_URL, DOCS_URL]
    task = (await signed_in.get("/api/v1/tasks")).json()
    assert any(t["kind"] == "learn.lab" and t["status"] == "done" for t in task["items"])


async def test_a_lab_that_cant_be_checked_fails_honestly(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    def unchecked(messages: list[dict[str, Any]], schema: Any) -> LabDraft:
        draft = lab(messages, schema)
        return draft.model_copy(update={"steps": draft.steps[:2]})  # a lab needs 3

    ai.on("learn.lab", unchecked)
    post_id = await _lora_post(signed_in)
    started = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "lab"})
    piece = (await signed_in.get(f"{API}/pieces/{started.json()['id']}")).json()
    assert piece["status"] == "failed"
    assert piece["content"] is None
    assert "check against its sources" in piece["error"]
    # It was written once more, told what was wrong, before giving up.
    assert len(ai.calls_for("learn.lab")) == 2
    assert "the lab needs at least 3" in ai.calls_for("learn.lab")[1].messages[-1]["content"]
    # Asking again tries again.
    ai.on("learn.lab", lab)
    retried = await signed_in.post(f"{API}/posts/{post_id}/pieces", json={"kind": "lab"})
    assert retried.status_code == 202
    assert (await signed_in.get(f"{API}/pieces/{retried.json()['id']}")).json()["status"] == "ready"


async def test_only_people_who_saw_a_post_get_its_summary_count_once(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
) -> None:
    """Two people with the same depth share one summary per post."""
    await _ready(signed_in)
    await _fill()
    await _today(signed_in)
    await _second_user(signed_in, "second@example.com")
    await _ready(signed_in)
    body = await _today(signed_in)
    assert len(body["posts"]) == 3
    assert len(ai.calls_for("learn.summary")) == 3  # written once, shared
    async with session_scope() as db:
        marks = (await db.execute(select(LearnUserPost))).scalars().all()
    assert len(marks) == 6


async def test_learn_now_fills_everything_at_once(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    capsys: pytest.CaptureFixture[str],
) -> None:
    await _ready(signed_in)
    await learn_now.run(max_posts=50)
    out = capsys.readouterr().out
    assert "6 new" in out
    assert "aina@example.com: 3 posts (ready)" in out
    await learn_now.run(max_posts=50)
    assert "today's edition is already ready" in capsys.readouterr().out
