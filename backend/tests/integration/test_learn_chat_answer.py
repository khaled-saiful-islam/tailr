"""Writing a chat answer: from the post, or searching and reading the web, within limits."""

from __future__ import annotations

import json
import uuid
from datetime import datetime
from typing import Any

import httpx
import pytest
from sqlalchemy import select, update

from app.ai.fake import FakeAIClient
from app.ai.stream import ToolCall, Turn
from app.core.db import session_scope
from app.core.errors import UpstreamError
from app.modules.auth.models import User
from app.modules.learn.chat import answer as chat_answer
from app.modules.learn.chat import live, starters
from app.modules.learn.chat import prompts as chat_prompts
from app.modules.learn.chat import search as chat_search
from app.modules.learn.chat.models import (
    LearnChat,
    LearnChatMessage,
    LearnChatStarters,
    MessageRole,
    MessageStatus,
)
from app.modules.learn.chat.tools import MAX_TURNS
from app.modules.learn.models import LearnPost, LearnSettings
from app.modules.learn.professions import label_for
from app.modules.learn.reader import Article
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

NANO = "https://mistral.ai/news/nano"
FAILED = "This answer didn't finish. Ask again."


async def _ask(
    client: httpx.AsyncClient, question: str = "What is new here?", earlier: int = 0
) -> uuid.UUID:
    """A chat on the first post with `earlier` finished exchanges, then a writing answer."""
    await _ready(client)
    await _fill()
    post_id = uuid.UUID((await _today(client))["posts"][0]["id"])
    async with session_scope() as db:
        user_id = (await db.execute(select(User.id))).scalar_one()
        chat = LearnChat(user_id=user_id, post_id=post_id)
        db.add(chat)
        await db.flush()
        for n in range(earlier):
            db.add(
                LearnChatMessage(
                    chat_id=chat.id, role=MessageRole.QUESTION, text=f"Earlier question {n}?"
                )
            )
            db.add(
                LearnChatMessage(
                    chat_id=chat.id, role=MessageRole.ANSWER, text=f"Earlier answer {n}."
                )
            )
            await db.flush()
        db.add(LearnChatMessage(chat_id=chat.id, role=MessageRole.QUESTION, text=question))
        await db.flush()
        answer = LearnChatMessage(
            chat_id=chat.id, role=MessageRole.ANSWER, status=MessageStatus.WRITING
        )
        db.add(answer)
        await db.flush()
        return answer.id


async def _answer(answer_id: uuid.UUID) -> LearnChatMessage:
    async with session_scope() as db:
        row = await db.get(LearnChatMessage, answer_id)
        assert row is not None
        db.expunge(row)
        return row


async def _events(answer_id: uuid.UUID) -> list[tuple[str, dict[str, Any]]]:
    rows = live.follow(answer_id, block_ms=50, idle_blocks=1)
    return [(event, data) async for _, event, data in rows]


def _follow_ups(messages: list[dict[str, Any]], schema: Any) -> Any:
    return schema(questions=["How does it compare?", "How do I try it?"])


@pytest.fixture
def searching(monkeypatch: pytest.MonkeyPatch, web: FakeWeb) -> list[str]:
    asked: list[str] = []

    async def search(query: str, now: datetime) -> list[chat_search.Result]:
        asked.append(query)
        return [chat_search.Result("Mistral 5 Nano", NANO, "Small.")]

    monkeypatch.setattr(chat_search, "search", search)
    web.pages[NANO] = Article(text="Mistral 5 Nano runs on a laptop with 16 GB of memory.")
    return asked


async def test_answers_from_the_post_without_searching(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    answer_id = await _ask(signed_in)
    ai.on("learn.chat", lambda messages, tools: "Two open-weight models [1].")
    ai.on("learn.chat.follow_ups", _follow_ups)
    await chat_answer.write_answer(answer_id)

    saved = await _answer(answer_id)
    async with session_scope() as db:
        post = (
            await db.execute(
                select(LearnPost).where(
                    LearnPost.id == (await db.get(LearnChat, saved.chat_id)).post_id
                )
            )
        ).scalar_one()
    assert saved.status == MessageStatus.DONE
    assert saved.text == "Two open-weight models [1]."
    assert saved.sources == [{"number": 1, "name": post.source_name, "url": post.url}]
    assert saved.steps == [{"kind": "post", "label": "Reading the post", "done": True}]
    assert saved.follow_ups == ["How does it compare?", "How do I try it?"]
    events = await _events(answer_id)
    assert "".join(data["delta"] for event, data in events if event == "text") == saved.text
    assert [event for event, _ in events][-3:] == ["sources", "follow_ups", "done"]


async def test_searches_reads_then_answers(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    searching: list[str],
) -> None:
    answer_id = await _ask(signed_in, "Can I run Mistral 5 Nano on my laptop?")
    turns = iter(
        [
            Turn("", (ToolCall("c1", "search_web", '{"query": "Mistral 5 Nano hardware"}'),)),
            Turn("", (ToolCall("c2", "read_page", json.dumps({"url": NANO})),)),
            "Yes: it needs 16 GB of memory [2].",
        ]
    )
    ai.on("learn.chat", lambda messages, tools: next(turns))
    ai.on("learn.chat.follow_ups", _follow_ups)
    await chat_answer.write_answer(answer_id)

    saved = await _answer(answer_id)
    assert saved.text == "Yes: it needs 16 GB of memory [2]."
    assert [s["number"] for s in saved.sources] == [1, 2]
    assert saved.sources[1] == {"number": 2, "name": "mistral.ai", "url": NANO}
    assert saved.steps == [
        {"kind": "post", "label": "Reading the post", "done": True},
        {"kind": "search", "label": "Mistral 5 Nano hardware", "done": True},
        {"kind": "read", "label": "mistral.ai", "done": True},
    ]
    third = ai.calls_for("learn.chat")[2].messages
    assert third[-1]["role"] == "tool"
    assert third[-1]["content"].startswith(f"Source [2]: mistral.ai ({NANO})")


async def test_the_last_turn_has_no_tools(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    searching: list[str],
) -> None:
    answer_id = await _ask(signed_in)

    def always_searching(messages: list[dict[str, Any]], tools: list[Any]) -> Any:
        if not tools:
            return "Here is what I found."
        return Turn("", (ToolCall("c", "search_web", '{"query": "more"}'),))

    ai.on("learn.chat", always_searching).on("learn.chat.follow_ups", _follow_ups)
    await chat_answer.write_answer(answer_id)
    calls = ai.calls_for("learn.chat")
    assert len(calls) == MAX_TURNS
    assert calls[-1].tools == []
    assert all(call.tools for call in calls[:-1])
    assert (await _answer(answer_id)).text == "Here is what I found."


async def test_only_the_last_six_exchanges_are_sent(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    answer_id = await _ask(signed_in, "And now?", earlier=8)
    ai.on("learn.chat", lambda messages, tools: "Fine [1].").on(
        "learn.chat.follow_ups", _follow_ups
    )
    await chat_answer.write_answer(answer_id)
    sent = json.dumps(ai.calls_for("learn.chat")[0].messages)
    assert "Earlier question 0?" not in sent
    assert "Earlier question 1?" not in sent
    assert all(f"Earlier question {n}?" in sent for n in range(2, 8))
    assert ai.calls_for("learn.chat")[0].messages[-1] == {"role": "user", "content": "And now?"}


async def test_nothing_about_the_person_reaches_the_model(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    answer_id = await _ask(signed_in)
    ai.on("learn.chat", lambda messages, tools: "Fine [1].").on(
        "learn.chat.follow_ups", _follow_ups
    )
    await chat_answer.write_answer(answer_id)
    sent = json.dumps([call.messages for call in ai.calls if call.purpose.startswith("learn.chat")])
    assert "Aina" not in sent
    assert "Rahman" not in sent
    assert "aina@example.com" not in sent


async def test_answers_in_the_readers_language(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    answer_id = await _ask(signed_in)
    async with session_scope() as db:
        await db.execute(update(LearnSettings).values(language="ms"))
    ai.on("learn.chat", lambda messages, tools: "Baik [1].").on(
        "learn.chat.follow_ups", _follow_ups
    )
    await chat_answer.write_answer(answer_id)
    system = ai.calls_for("learn.chat")[0].messages[0]["content"]
    assert "Bahasa Malaysia" in system


async def test_a_failed_answer_is_marked_failed(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    answer_id = await _ask(signed_in)

    def broken(messages: list[dict[str, Any]], tools: list[Any]) -> Any:
        raise UpstreamError("The AI service didn't answer. Please try again shortly.")

    ai.on("learn.chat", broken)
    await chat_answer.write_answer(answer_id)
    assert (await _answer(answer_id)).status == MessageStatus.FAILED
    assert (await _events(answer_id))[-1] == ("failed", {"message": FAILED})


async def test_follow_ups_that_fail_still_leave_the_answer(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    answer_id = await _ask(signed_in)
    ai.on("learn.chat", lambda messages, tools: "Fine [1].")  # no follow-ups handler: it fails
    await chat_answer.write_answer(answer_id)
    saved = await _answer(answer_id)
    assert (saved.status, saved.follow_ups) == (MessageStatus.DONE, [])


async def test_starters_are_written_once_and_shared(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    post_id = uuid.UUID((await _today(signed_in))["posts"][0]["id"])
    async with session_scope() as db:
        user_id = (await db.execute(select(User.id))).scalar_one()
    four = ["What is it?", "Why now?", "How do I try it?", "What should I learn?"]
    ai.on("learn.chat.starters", lambda messages, schema: schema(questions=four))
    await starters.write_starters(post_id, "using", "en", user_id)
    await starters.write_starters(post_id, "using", "en", user_id)
    assert len(ai.calls_for("learn.chat.starters")) == 1
    async with session_scope() as db:
        rows = (await db.execute(select(LearnChatStarters))).scalars().all()
    assert [row.questions for row in rows] == [four]


async def test_broken_tool_calls_still_get_an_answer(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    searching: list[str],
) -> None:
    """Bad JSON, no call id, a tool that doesn't exist: each gets a plain reply, and what's
    sent back to the model is always well formed."""
    answer_id = await _ask(signed_in)
    turns = iter(
        [
            Turn("", (ToolCall("", "search_web", "{not json"), ToolCall("c2", "make_tea", "{}"))),
            "Fine [1].",
        ]
    )
    ai.on("learn.chat", lambda messages, tools: next(turns)).on(
        "learn.chat.follow_ups", _follow_ups
    )
    await chat_answer.write_answer(answer_id)

    assert (await _answer(answer_id)).status == MessageStatus.DONE
    sent = ai.calls_for("learn.chat")[1].messages
    calls = sent[-3]["tool_calls"]
    assert all(call["id"] for call in calls)
    assert [json.loads(call["function"]["arguments"]) for call in calls] == [{}, {}]
    assert [m["tool_call_id"] for m in sent[-2:]] == [call["id"] for call in calls]


async def test_earlier_answers_are_sent_without_their_marks(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    """An earlier answer's [2] meant its own source 2; left in, the model could reuse it."""
    answer_id = await _ask(signed_in, "And now?", earlier=1)
    async with session_scope() as db:
        await db.execute(
            update(LearnChatMessage)
            .where(LearnChatMessage.text == "Earlier answer 0.")
            .values(text="It runs on a laptop [2]. Both are open [1, 2].")
        )
    ai.on("learn.chat", lambda messages, tools: "Fine [1].").on(
        "learn.chat.follow_ups", _follow_ups
    )
    await chat_answer.write_answer(answer_id)
    sent = ai.calls_for("learn.chat")[0].messages
    assert {"role": "assistant", "content": "It runs on a laptop. Both are open."} in sent


async def test_starters_say_nothing_about_who_opened_the_chat_first(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    """Starters are shared by everyone at the same depth and language, so they can't be
    written for the first opener's field."""
    await _ready(signed_in)
    await _fill()
    post_id = uuid.UUID((await _today(signed_in))["posts"][0]["id"])
    async with session_scope() as db:
        settings = (await db.execute(select(LearnSettings))).scalar_one()
        field = label_for(settings.groups[0])
    four = ["What is it?", "Why now?", "How do I try it?", "What should I learn?"]
    ai.on("learn.chat.starters", lambda messages, schema: schema(questions=four))
    await starters.write_starters(post_id, "using", "en", settings.user_id)
    sent = json.dumps(ai.calls_for("learn.chat.starters")[0].messages)
    assert field not in sent


def test_the_prompt_leaves_no_way_to_give_up_before_searching() -> None:
    """Given a ready-made "couldn't find it" line, the model sent it in place of a search
    for questions the post doesn't answer (e.g. "will it work in Tamil?")."""
    system = chat_prompts.ANSWER_SYSTEM
    assert "couldn't find it" not in system
    assert "search the web before" in system.lower()
