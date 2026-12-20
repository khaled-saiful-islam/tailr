"""Writing the stored summaries again, after the way summaries are written changes: every
post on people's pages gets the new summary, and its read-aloud audio is made again."""

from __future__ import annotations

from typing import Any

import httpx
import pytest

from app.ai.fake import FakeAIClient
from app.modules.learn import summaries
from app.modules.learn.ai_schemas import SummaryDraft
from app.modules.learn.budget import SharedBudgetExhaustedError
from app.scripts import learn_summaries
from tests.integration.test_learn import (
    API,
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


def _longer(messages: list[dict[str, Any]], schema: Any) -> SummaryDraft:
    first = messages[1]["content"].split("\n\n", 1)[1].split(". ")[0]
    return SummaryDraft(sentences=[f"{first}.", "Here is what is new.", "Here is who it is for."])


async def test_stored_summaries_are_written_again_and_read_aloud_anew(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    before = (await _today(signed_in))["posts"]
    post = before[0]
    assert (await signed_in.get(f"{API}/posts/{post['id']}/audio")).status_code == 200
    assert len(ai.calls_for("learn.audio")) == 1

    ai.on("learn.summary", _longer)
    assert await summaries.rewrite_stored() == (len(before), 0)

    after = {p["id"]: p["summary"] for p in (await _today(signed_in))["posts"]}
    ending = "Here is what is new. Here is who it is for."
    assert all(text.endswith(ending) for text in after.values())
    # The old audio read the old summary, so it's made again from the new one.
    assert (await signed_in.get(f"{API}/posts/{post['id']}/audio")).status_code == 200
    spoken = ai.calls_for("learn.audio")
    assert len(spoken) == 2
    assert spoken[1].messages[0]["input"].endswith("Here is who it is for.")


async def test_a_summary_that_cannot_be_written_again_keeps_its_old_text(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    before = {p["id"]: p["summary"] for p in (await _today(signed_in))["posts"]}

    ai.on("learn.summary", lambda messages, schema: SummaryDraft(sentences=[]))
    assert await summaries.rewrite_stored() == (0, len(before))
    assert {p["id"]: p["summary"] for p in (await _today(signed_in))["posts"]} == before


async def test_the_command_says_what_it_did(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await learn_summaries.run()
    assert "0 summaries written again, 0 kept" in capsys.readouterr().out

    await _ready(signed_in)
    await _fill()
    await _today(signed_in)  # today's list is built, and its summaries written
    await learn_summaries.run()
    assert "3 summaries written again, 0 kept" in capsys.readouterr().out

    async def used_up() -> None:
        raise SharedBudgetExhaustedError()

    monkeypatch.setattr(summaries, "ensure_shared_budget", used_up)
    await learn_summaries.run()
    assert "budget is used up" in capsys.readouterr().out
