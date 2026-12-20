"""A streamed, tool-calling chat call: the ILMU client and the fake."""

from __future__ import annotations

import json
import uuid
from typing import Any

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncConnection

from app.ai.client import IlmuClient
from app.ai.fake import FakeAIClient
from app.ai.models import AiRun
from app.ai.stream import ToolCall, Turn
from app.core.config import get_settings
from app.core.db import session_scope
from app.core.errors import PermissionDeniedError, UpstreamError
from app.modules.auth.models import User

TOOLS = [{"type": "function", "function": {"name": "search_web", "parameters": {}}}]
MESSAGES = [{"role": "user", "content": "What is new?"}]


@pytest.fixture(autouse=True)
def _isolated(connection: AsyncConnection) -> None:
    """Metering writes to the rolled-back test transaction."""


def _sse(*chunks: dict[str, Any]) -> bytes:
    lines = [f"data: {json.dumps(chunk)}\n\n" for chunk in chunks]
    return ("".join(lines) + "data: [DONE]\n\n").encode()


def _delta(content: str) -> dict[str, Any]:
    return {"choices": [{"index": 0, "delta": {"content": content}}]}


def _client(handler: Any) -> IlmuClient:
    client = IlmuClient()
    client.settings = get_settings().model_copy(update={"llm_api_key": "test-key"})
    client._http = httpx.AsyncClient(
        transport=httpx.MockTransport(handler), base_url="https://ilmu.test/v1"
    )
    return client


class Sink:
    def __init__(self) -> None:
        self.parts: list[str] = []

    async def __call__(self, text: str) -> None:
        self.parts.append(text)


async def _runs() -> list[AiRun]:
    async with session_scope() as db:
        return list((await db.execute(select(AiRun))).scalars())


async def _user_id() -> uuid.UUID:
    async with session_scope() as db:
        return (await db.execute(select(User.id))).scalar_one()


async def test_converse_streams_and_meters_the_call(signed_in: httpx.AsyncClient) -> None:
    seen: list[httpx.Request] = []
    usage = {"prompt_tokens": 12, "completion_tokens": 3}

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        body = _sse(_delta("Two "), _delta("models."), {"choices": [], "usage": usage})
        return httpx.Response(200, content=body, headers={"content-type": "text/event-stream"})

    client = _client(handler)
    sink = Sink()
    user_id = await _user_id()
    turn = await client.converse(
        MESSAGES, tools=TOOLS, purpose="learn.chat", user_id=user_id, on_text=sink
    )
    assert turn == Turn("Two models.", ())
    assert sink.parts == ["Two ", "models."]
    sent = json.loads(seen[0].content)
    assert seen[0].url.path == "/v1/chat/completions"
    assert sent["stream"] is True
    assert sent["stream_options"] == {"include_usage": True}
    assert sent["tools"] == TOOLS
    assert sent["tool_choice"] == "auto"
    (run,) = await _runs()
    assert (run.purpose, run.user_id, run.prompt_tokens, run.completion_tokens, run.status) == (
        "learn.chat",
        user_id,
        12,
        3,
        "ok",
    )
    await client.aclose()


async def test_converse_without_tools_sends_no_tool_choice() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, content=_sse(_delta("Done.")))

    client = _client(handler)
    await client.converse(MESSAGES, tools=[], purpose="learn.chat", user_id=None, on_text=Sink())
    sent = json.loads(seen[0].content)
    assert "tools" not in sent
    assert "tool_choice" not in sent
    await client.aclose()


async def test_converse_without_usage_meters_the_estimate() -> None:
    client = _client(lambda request: httpx.Response(200, content=_sse(_delta("Hi."))))
    await client.converse(MESSAGES, tools=TOOLS, purpose="learn.chat", user_id=None, on_text=Sink())
    (run,) = await _runs()
    assert run.prompt_tokens > 0
    await client.aclose()


async def test_converse_respects_the_allowance(monkeypatch: pytest.MonkeyPatch) -> None:
    async def switched_off(user_id: uuid.UUID) -> tuple[bool, int]:
        return False, 0

    monkeypatch.setattr("app.ai.client.allowance", switched_off)
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, content=_sse(_delta("Hi.")))

    client = _client(handler)
    with pytest.raises(PermissionDeniedError) as caught:
        await client.converse(
            MESSAGES, tools=TOOLS, purpose="learn.chat", user_id=uuid.uuid4(), on_text=Sink()
        )
    assert caught.value.code == "ai_disabled"
    assert seen == []
    await client.aclose()


async def test_a_failed_stream_is_an_upstream_error() -> None:
    client = _client(lambda request: httpx.Response(500))
    with pytest.raises(UpstreamError):
        await client.converse(
            MESSAGES, tools=TOOLS, purpose="learn.chat", user_id=None, on_text=Sink()
        )
    (run,) = await _runs()
    assert run.status == "error"
    await client.aclose()


async def test_the_fake_streams_words_and_returns_tool_calls() -> None:
    call = ToolCall("c1", "search_web", '{"query": "x"}')
    answers: list[Any] = ["Two open models.", Turn("", (call,))]
    fake = FakeAIClient().on("learn.chat", lambda messages, tools: answers.pop(0))
    sink = Sink()
    first = await fake.converse(
        MESSAGES, tools=TOOLS, purpose="learn.chat", user_id=None, on_text=sink
    )
    assert first == Turn("Two open models.", ())
    assert sink.parts == ["Two ", "open ", "models."]
    second = await fake.converse(
        MESSAGES, tools=[], purpose="learn.chat", user_id=None, on_text=sink
    )
    assert second.tool_calls == (call,)
    assert [c.tools for c in fake.calls_for("learn.chat")] == [TOOLS, []]
