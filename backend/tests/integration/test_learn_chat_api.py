"""The chat API: ask about a post, follow the answer live, list chats, start over."""

from __future__ import annotations

import json
import uuid
from datetime import timedelta
from typing import Any

import httpx
import pytest
from sqlalchemy import event, select, update
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncSession

from app.ai.fake import FakeAIClient
from app.api import deps
from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.db import session_scope
from app.core.redis import get_redis
from app.modules.auth.models import User
from app.modules.learn.chat import live
from app.modules.learn.chat.models import LearnChat, LearnChatMessage, MessageRole, MessageStatus
from app.modules.learn.chat.starters import DEFAULT_STARTERS
from app.modules.learn.models import LearnUserPost
from tests.integration.test_learn import (
    API,
    FakeLearnSource,
    FakeWeb,
    _fill,
    _ready,
    _second_user,
    _today,
    ai,
    sources,
    web,
)

__all__ = ["ai", "sources", "web"]  # fixtures, used by name

FOUR = ["What is it?", "Why now?", "How do I try it?", "What should I learn?"]


@pytest.fixture
def chatting(ai: FakeAIClient) -> FakeAIClient:
    return (
        ai.on("learn.chat", lambda messages, tools: f"About that [1]: {messages[-1]['content']}")
        .on("learn.chat.follow_ups", lambda messages, schema: schema(questions=["What next?"]))
        .on("learn.chat.starters", lambda messages, schema: schema(questions=FOUR))
    )


async def _posts(client: httpx.AsyncClient) -> list[str]:
    await _ready(client)
    await _fill()
    return [p["id"] for p in (await _today(client))["posts"]]


async def _ask(
    client: httpx.AsyncClient, post_id: str, text: str = "What is new?"
) -> httpx.Response:
    return await client.post(f"{API}/posts/{post_id}/chat/questions", json={"text": text})


async def _chat(client: httpx.AsyncClient, post_id: str) -> dict[str, Any]:
    response = await client.get(f"{API}/posts/{post_id}/chat")
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


def _events(body: str) -> list[tuple[str, dict[str, Any]]]:
    found: list[tuple[str, dict[str, Any]]] = []
    for block in body.replace("\r\n", "\n").split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines() if ": " in line)
        if "event" in lines:
            found.append((lines["event"], json.loads(lines.get("data") or "{}")))
    return found


async def test_first_question_creates_the_chat_and_saves_the_post(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    before = await _chat(signed_in, post_id)
    assert (before["id"], before["messages"]) == (None, [])
    started = await _ask(signed_in, post_id)
    assert started.status_code == 202, started.text
    body = started.json()
    assert body["question"]["text"] == "What is new?"
    chat = await _chat(signed_in, post_id)
    assert chat["id"] == body["chat_id"]
    assert [m["role"] for m in chat["messages"]] == ["question", "answer"]
    assert chat["messages"][1]["status"] == "done"
    assert chat["messages"][1]["text"] == "About that [1]: What is new?"
    saved = (await signed_in.get(f"{API}/saved")).json()["posts"]
    assert [p["id"] for p in saved] == [post_id]


async def test_one_chat_per_post(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    first = (await _ask(signed_in, post_id, "One?")).json()
    second = (await _ask(signed_in, post_id, "Two?")).json()
    assert first["chat_id"] == second["chat_id"]
    chat = await _chat(signed_in, post_id)
    assert [m["text"] for m in chat["messages"] if m["role"] == "question"] == ["One?", "Two?"]
    # The second answer was given the first exchange.
    sent = chatting.calls_for("learn.chat")[1].messages
    assert {"role": "user", "content": "One?"} in sent


async def _writing(post_id: str, *, minutes_ago: int = 0) -> uuid.UUID:
    """A chat on the post with an answer still being written."""
    async with session_scope() as db:
        user_id = (
            await db.execute(select(User.id).where(User.email == "aina@example.com"))
        ).scalar_one()
        chat = LearnChat(user_id=user_id, post_id=uuid.UUID(post_id))
        db.add(chat)
        await db.flush()
        db.add(LearnChatMessage(chat_id=chat.id, role=MessageRole.QUESTION, text="Still going?"))
        answer = LearnChatMessage(
            chat_id=chat.id, role=MessageRole.ANSWER, status=MessageStatus.WRITING
        )
        db.add(answer)
        await db.flush()
        if minutes_ago:
            await db.execute(
                update(LearnChatMessage)
                .where(LearnChatMessage.id == answer.id)
                .values(updated_at=utcnow() - timedelta(minutes=minutes_ago))
            )
        return answer.id


async def test_two_questions_at_once_one_is_refused(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    await _writing(post_id)
    refused = await _ask(signed_in, post_id)
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "chat_busy"


async def test_an_answer_writing_for_over_ten_minutes_counts_as_failed(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    await _writing(post_id, minutes_ago=11)
    chat = await _chat(signed_in, post_id)
    assert chat["messages"][1]["status"] == "failed"
    assert (await _ask(signed_in, post_id)).status_code == 202


async def test_the_daily_limit(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(get_settings(), "learn_chat_questions_daily", 2)
    post_id = (await _posts(signed_in))[0]
    assert (await _chat(signed_in, post_id))["questions_left"] == 2
    await _ask(signed_in, post_id)
    assert (await _chat(signed_in, post_id))["questions_left"] == 1
    await _ask(signed_in, post_id)
    chat = await _chat(signed_in, post_id)
    assert chat["questions_left"] == 0
    assert chat["questions_reset_at"] is not None
    refused = await _ask(signed_in, post_id)
    assert refused.status_code == 429
    assert refused.json()["error"]["code"] == "chat_daily_limit"
    assert refused.json()["error"]["message"] == (
        "You've asked today's questions. You can ask more within 24 hours."
    )
    await signed_in.delete(f"{API}/chats/{chat['id']}/messages")
    assert (await _chat(signed_in, post_id))["questions_left"] == 0


async def test_ai_turned_off_is_refused_before_anything_is_saved(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    post_id = (await _posts(signed_in))[0]

    async def switched_off(user_id: uuid.UUID) -> tuple[bool, int]:
        return False, 0

    monkeypatch.setattr("app.ai.client.allowance", switched_off)
    refused = await _ask(signed_in, post_id)
    assert refused.status_code == 403
    assert refused.json()["error"]["code"] == "ai_disabled"
    async with session_scope() as db:
        assert (await db.execute(select(LearnChat))).first() is None


async def test_a_question_too_long_or_empty_is_422(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    assert (await _ask(signed_in, post_id, "x" * 1001)).status_code == 422
    assert (await _ask(signed_in, post_id, "   ")).status_code == 422
    assert (await _ask(signed_in, post_id, "x" * 1000)).status_code == 202


async def test_chats_newest_first_with_the_last_question(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    first, second = (await _posts(signed_in))[:2]
    await _ask(signed_in, first, "Old one?")
    await _ask(signed_in, second, "Newer one?")
    await _ask(signed_in, first, "Newest one?")
    async with session_scope() as db:  # one transaction in tests: spread the times out
        rows = (await db.execute(select(LearnChatMessage).order_by(LearnChatMessage.seq))).scalars()
        for n, row in enumerate(rows):
            row.created_at = utcnow() - timedelta(minutes=10 - n)
    chats = (await signed_in.get(f"{API}/chats")).json()["chats"]
    assert [c["post"]["id"] for c in chats] == [first, second]
    assert (chats[0]["questions"], chats[0]["last_question"]) == (2, "Newest one?")
    assert chats[1]["post"]["title"]


async def test_a_chat_stays_after_not_for_me(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    await _ask(signed_in, post_id)
    await signed_in.post(f"{API}/posts/{post_id}/not-for-me", json={"reason": None})
    chats = (await signed_in.get(f"{API}/chats")).json()["chats"]
    assert [c["post"]["id"] for c in chats] == [post_id]
    assert len((await _chat(signed_in, post_id))["messages"]) == 2


async def test_someone_elses_chat_and_answer_are_404(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    body = (await _ask(signed_in, post_id)).json()
    await _second_user(signed_in, "second@example.com")
    assert (await signed_in.get(f"{API}/posts/{post_id}/chat")).status_code == 404
    assert (await _ask(signed_in, post_id)).status_code == 404
    live_url = f"{API}/chat-answers/{body['answer']['id']}/live"
    assert (await signed_in.get(live_url)).status_code == 404
    assert (await signed_in.delete(f"{API}/chats/{body['chat_id']}/messages")).status_code == 404
    assert (await signed_in.get(f"{API}/chats")).json()["chats"] == []


async def test_live_replays_after_a_reconnect(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    post_id = (await _posts(signed_in))[0]
    answer_id = await _writing(post_id)
    await live.emit(answer_id, "step", {"kind": "post", "label": "Reading the post", "done": True})
    await live.emit(answer_id, "text", {"delta": "Hello"})
    await live.emit(answer_id, "done", {})
    url = f"{API}/chat-answers/{answer_id}/live"
    first = await signed_in.get(url)
    assert first.status_code == 200
    assert [e for e, _ in _events(first.text)] == ["step", "text", "done"]
    again = await signed_in.get(url)
    assert _events(again.text) == _events(first.text)
    entries = await get_redis().xrange(live.stream_key(answer_id))
    after = await signed_in.get(url, headers={"Last-Event-ID": str(entries[0][0])})
    assert [e for e, _ in _events(after.text)] == ["text", "done"]


async def test_live_on_a_finished_answer_sends_it_from_the_database(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    body = (await _ask(signed_in, post_id)).json()
    answer_id = body["answer"]["id"]
    await get_redis().delete(live.stream_key(uuid.UUID(answer_id)))
    events = _events((await signed_in.get(f"{API}/chat-answers/{answer_id}/live")).text)
    assert [e for e, _ in events] == ["step", "text", "sources", "follow_ups", "done"]
    assert events[1][1] == {"delta": "About that [1]: What is new?"}
    assert events[3][1] == {"questions": ["What next?"]}


async def test_start_over_clears_the_messages(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    body = (await _ask(signed_in, post_id)).json()
    cleared = await signed_in.delete(f"{API}/chats/{body['chat_id']}/messages")
    assert cleared.status_code == 204
    chat = await _chat(signed_in, post_id)
    assert chat["messages"] == []
    assert len(chat["starters"]) == 4
    assert (await signed_in.get(f"{API}/chats")).json()["chats"] == []  # no empty chats


async def test_start_over_waits_for_a_writing_answer(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    await _writing(post_id)
    chat_id = (await _chat(signed_in, post_id))["id"]
    refused = await signed_in.delete(f"{API}/chats/{chat_id}/messages")
    assert refused.status_code == 409


async def test_post_rows_say_when_there_is_a_chat(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    posts = await _posts(signed_in)
    await _ask(signed_in, posts[0])
    today = (await _today(signed_in))["posts"]
    assert {p["id"]: p["has_chat"] for p in today} == {p: p == posts[0] for p in posts}
    saved = (await signed_in.get(f"{API}/saved")).json()["posts"]
    assert [p["has_chat"] for p in saved] == [True]


async def test_new_chat_shows_default_starters_then_written_ones(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    post_id = (await _posts(signed_in))[0]
    assert (await _chat(signed_in, post_id))["starters"] == list(DEFAULT_STARTERS)
    assert (await _chat(signed_in, post_id))["starters"] == FOUR
    assert len(chatting.calls_for("learn.chat.starters")) == 1


async def test_a_post_never_shown_is_404(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
) -> None:
    await _posts(signed_in)
    async with session_scope() as db:
        await db.execute(LearnUserPost.__table__.delete())
    assert (await signed_in.get(f"{API}/posts/{uuid.uuid4()}/chat")).status_code == 404


async def test_a_first_question_locks_the_chat_before_checking_it_is_free(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
    connection: AsyncConnection,
) -> None:
    """Two first questions at once: the chat row is made and locked before the busy check,
    so the second waits for the first and is refused, whatever order they arrive in."""
    post_id = (await _posts(signed_in))[0]
    statements: list[str] = []

    def record(conn: object, cursor: object, statement: str, *args: object) -> None:
        statements.append(" ".join(statement.lower().split()))

    event.listen(connection.sync_connection, "before_cursor_execute", record)
    try:
        assert (await _ask(signed_in, post_id)).status_code == 202
    finally:
        event.remove(connection.sync_connection, "before_cursor_execute", record)

    def first(match: str) -> int:
        return next(i for i, s in enumerate(statements) if match in s)

    made = first("insert into learn_chats")
    locked = next(
        i for i, s in enumerate(statements) if "from learn_chats" in s and "for update" in s
    )
    checked = first("from learn_chat_messages")
    assert made < locked < checked < first("insert into learn_chat_messages")


async def test_following_an_answer_holds_no_database_connection(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    chatting: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A stream can stay open for minutes; it must not keep a pooled connection or a lock."""
    post_id = (await _posts(signed_in))[0]
    answer_id = await _writing(post_id)
    real = deps.session_factory
    made: list[AsyncSession] = []

    def recording() -> object:
        factory = real()

        def make() -> AsyncSession:
            session = factory()
            made.append(session)
            return session

        return make

    async def follow(answer: uuid.UUID, *, after: str = "0-0", **_: object) -> Any:
        open_while_streaming.extend(s.in_transaction() for s in made)
        yield "1-0", "done", {}

    open_while_streaming: list[bool] = []
    monkeypatch.setattr(deps, "session_factory", recording)
    monkeypatch.setattr(live, "follow", follow)
    response = await signed_in.get(f"{API}/chat-answers/{answer_id}/live")
    assert response.status_code == 200
    assert open_while_streaming
    assert not any(open_while_streaming)
