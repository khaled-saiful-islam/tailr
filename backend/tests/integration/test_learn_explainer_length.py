"""An explainer is three to four minutes of reading: the post in full, and for a short post,
more reports of the story found on the web, then general background."""

from __future__ import annotations

import re
from typing import Any

import httpx
import pytest

from app.ai.fake import FakeAIClient
from app.modules.learn import more_reports
from app.modules.learn.ai_schemas import ExplainerDraft, Unsupported, Verdict
from app.modules.learn.models import LearnPost
from app.modules.learn.reader import Article
from tests.integration.test_learn import (
    API,
    FakeLearnSource,
    FakeWeb,
    _lora_post,
    _words,
    ai,
    explain,
    sources,
    web,
)

__all__ = ["ai", "sources", "web"]  # fixtures, used by name

GUIDE_URL = "https://adapters.dev/lora-guide"
BATCH_URL = "https://batch.dev/lora"
LONG_REPORT = _words("lora", "adapters", "rank", "training", "memory", "weights", "guide")
BACKGROUND = [
    "Fine-tuning means teaching a trained model a narrower task with new examples.",
    "Acme Turbo is the fastest way to do it.",
]


def _paragraph(topic: str) -> str:
    sentences = (f"The adapter learns the {topic} part {word} of the whole task." for word in WORDS)
    return " ".join(sentences)


WORDS = ["alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta", "iota", "kappa"]
DETAILS = [_paragraph(topic) for topic in ("first", "second", "third", "fourth", "fifth", "sixth")]


def long_explain(messages: list[dict[str, Any]], schema: Any) -> ExplainerDraft:
    """A draft long enough to read for three to four minutes."""
    return explain(messages, schema).model_copy(update={"details": DETAILS})


def _found(*links: dict[str, str]) -> Any:
    async def links_for(post: LearnPost) -> list[dict[str, str]]:
        return list(links)

    return links_for


async def _explainer(client: httpx.AsyncClient) -> dict[str, Any]:
    post_id = await _lora_post(client)
    started = await client.post(f"{API}/posts/{post_id}/pieces", json={"kind": "explainer"})
    assert started.status_code == 202, started.text
    piece = (await client.get(f"{API}/pieces/{started.json()['id']}")).json()
    assert piece["status"] == "ready", piece
    return piece


async def test_a_short_post_is_explained_from_more_reports_of_the_story(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        more_reports,
        "links",
        _found({"name": "Adapters", "url": GUIDE_URL}, {"name": "The Batch", "url": BATCH_URL}),
    )
    web.pages[GUIDE_URL] = Article(text=LONG_REPORT)
    web.pages[BATCH_URL] = Article(text=LONG_REPORT)
    ai.on("learn.explainer", long_explain)

    piece = await _explainer(signed_in)
    # The post first, then the reports it was explained from, cited as sources.
    assert [s["url"] for s in piece["sources"]][1:] == [GUIDE_URL, BATCH_URL]
    (call,) = ai.calls_for("learn.explainer")
    assert f"[2] Adapters ({GUIDE_URL})" in call.messages[1]["content"]
    # With enough to say, no background is asked for.
    assert "- background: an empty list" in call.messages[0]["content"]
    # The post in full, paragraph by paragraph.
    assert piece["content"]["details"] == DETAILS
    assert piece["content"]["background"] == []


async def test_still_short_after_searching_it_adds_general_background(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(more_reports, "links", _found())
    judged: list[str] = []

    def with_background(messages: list[dict[str, Any]], schema: Any) -> ExplainerDraft:
        return long_explain(messages, schema).model_copy(update={"background": BACKGROUND})

    def judge(messages: list[dict[str, Any]], schema: Any) -> Verdict:
        items = messages[1]["content"].split("Items:\n", 1)[1]
        judged.append(items)
        # Background may explain general ideas, but not name a product the sources don't.
        return Verdict(
            unsupported=[
                Unsupported(index=int(m.group(1)), reason="product not in the sources")
                for m in re.finditer(r"(?m)^(\d+)\. \(background\) Acme Turbo", items)
            ]
        )

    ai.on("learn.explainer", with_background).on("learn.judge", judge)
    piece = await _explainer(signed_in)

    system = ai.calls_for("learn.explainer")[0].messages[0]["content"]
    assert "general ideas" in system
    assert any("(background) Fine-tuning means" in batch for batch in judged)
    assert piece["content"]["background"] == [BACKGROUND[0]]


async def test_a_short_explainer_is_written_once_more_and_the_longer_kept(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(more_reports, "links", _found())
    drafts = iter([explain, long_explain])
    ai.on("learn.explainer", lambda messages, schema: next(drafts)(messages, schema))

    piece = await _explainer(signed_in)
    first, second = ai.calls_for("learn.explainer")
    assert "800 to 1,000 words" not in first.messages[-1]["content"]
    assert "800 to 1,000 words" in second.messages[-1]["content"]  # told how long to be
    assert piece["content"]["details"] == DETAILS


async def test_too_short_twice_keeps_the_longer_draft_rather_than_failing(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(more_reports, "links", _found())
    drafts = iter([DETAILS[:2], DETAILS[:1]])

    def shorter(messages: list[dict[str, Any]], schema: Any) -> ExplainerDraft:
        return explain(messages, schema).model_copy(update={"details": next(drafts)})

    ai.on("learn.explainer", shorter)
    piece = await _explainer(signed_in)
    assert len(ai.calls_for("learn.explainer")) == 2
    assert piece["content"]["details"] == DETAILS[:2]


async def test_a_short_draft_gets_one_rewrite_for_length_after_a_failed_check(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The check sometimes rejects a whole draft; a third try makes a failure rare, but
    length alone never costs more than one rewrite."""
    monkeypatch.setattr(more_reports, "links", _found())

    def unchecked(messages: list[dict[str, Any]], schema: Any) -> ExplainerDraft:
        return explain(messages, schema).model_copy(update={"key_points": ["Adapters."]})

    drafts = iter([unchecked, explain, long_explain])
    ai.on("learn.explainer", lambda messages, schema: next(drafts)(messages, schema))
    piece = await _explainer(signed_in)
    assert len(ai.calls_for("learn.explainer")) == 3
    assert piece["content"]["details"] == DETAILS
