"""Reading a streamed chat answer: text as it comes, tool calls joined up, usage at the end."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any

from app.ai.stream import ToolCall, read_stream


def _chunk(delta: dict[str, Any] | None = None, **extra: Any) -> str:
    body: dict[str, Any] = {"choices": [{"index": 0, "delta": delta or {}}], **extra}
    return f"data: {json.dumps(body)}"


async def _lines(*lines: str) -> AsyncIterator[str]:
    for line in lines:
        yield line


class Sink:
    def __init__(self) -> None:
        self.parts: list[str] = []

    async def __call__(self, text: str) -> None:
        self.parts.append(text)


async def test_text_deltas_reach_the_sink_in_order() -> None:
    sink = Sink()
    turn, _ = await read_stream(
        _lines(_chunk({"content": "Two "}), _chunk({"content": "models."}), "data: [DONE]"), sink
    )
    assert sink.parts == ["Two ", "models."]
    assert turn.text == "Two models."
    assert turn.tool_calls == ()


async def test_tool_call_split_across_chunks_is_joined() -> None:
    first = {
        "tool_calls": [
            {"index": 0, "id": "c1", "function": {"name": "search_web", "arguments": '{"qu'}}
        ]
    }
    second = {"tool_calls": [{"index": 0, "function": {"arguments": 'ery":"Mistral 5"}'}}]}
    sink = Sink()
    turn, _ = await read_stream(_lines(_chunk(first), _chunk(second), "data: [DONE]"), sink)
    assert turn.tool_calls == (ToolCall("c1", "search_web", '{"query":"Mistral 5"}'),)
    assert sink.parts == []


async def test_usage_from_the_last_chunk_is_returned() -> None:
    usage = {"prompt_tokens": 12, "completion_tokens": 3}
    last = f"data: {json.dumps({'choices': [], 'usage': usage})}"
    _, got = await read_stream(_lines(_chunk({"content": "Hi"}), last, "data: [DONE]"), Sink())
    assert got == usage


async def test_lines_that_are_not_data_are_ignored() -> None:
    sink = Sink()
    turn, usage = await read_stream(
        _lines(": ping", "", "event: x", _chunk({"content": "Hi"}), "data: [DONE]"), sink
    )
    assert turn.text == "Hi"
    assert usage is None
