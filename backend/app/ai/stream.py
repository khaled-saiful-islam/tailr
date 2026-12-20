"""Reading a streamed chat answer (OpenAI's server-sent events).

Each `data:` line carries a JSON chunk. Text arrives as `delta.content` pieces and goes to
the sink as it comes; tool calls arrive in pieces too, keyed by `index`, and are joined up;
with `stream_options.include_usage`, the last chunk carries the call's token usage.
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator, Awaitable, Callable
from dataclasses import dataclass
from typing import Any

TextSink = Callable[[str], Awaitable[None]]


@dataclass(frozen=True)
class ToolCall:
    id: str
    name: str
    arguments: str  # JSON text, as the model wrote it


@dataclass(frozen=True)
class Turn:
    """One answer from the model: what it wrote, and the tools it asked to use."""

    text: str
    tool_calls: tuple[ToolCall, ...]


def _chunk(line: str) -> dict[str, Any] | None:
    if not line.startswith("data:"):
        return None
    payload = line[len("data:") :].strip()
    if not payload or payload == "[DONE]":
        return None
    try:
        data = json.loads(payload)
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def _delta(chunk: dict[str, Any]) -> dict[str, Any]:
    choices = chunk.get("choices")
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        return {}
    delta = choices[0].get("delta")
    return delta if isinstance(delta, dict) else {}


def _join_tool_calls(
    parts: dict[int, dict[str, str]], pieces: list[Any]
) -> dict[int, dict[str, str]]:
    joined = {index: dict(part) for index, part in parts.items()}
    for piece in pieces:
        if not isinstance(piece, dict):
            continue
        index = int(piece.get("index") or 0)
        part = joined.setdefault(index, {"id": "", "name": "", "arguments": ""})
        named = piece.get("function")
        function: dict[str, Any] = named if isinstance(named, dict) else {}
        part["id"] = part["id"] or str(piece.get("id") or "")
        part["name"] = part["name"] or str(function.get("name") or "")
        part["arguments"] += str(function.get("arguments") or "")
    return joined


async def read_stream(
    lines: AsyncIterator[str], on_text: TextSink
) -> tuple[Turn, dict[str, Any] | None]:
    """The whole turn, sending its text to `on_text` piece by piece; and its usage, if sent."""
    text: list[str] = []
    calls: dict[int, dict[str, str]] = {}
    usage: dict[str, Any] | None = None
    async for line in lines:
        chunk = _chunk(line)
        if chunk is None:
            continue
        if isinstance(chunk.get("usage"), dict):
            usage = chunk["usage"]
        delta = _delta(chunk)
        content = delta.get("content")
        if isinstance(content, str) and content:
            text.append(content)
            await on_text(content)
        if isinstance(delta.get("tool_calls"), list):
            calls = _join_tool_calls(calls, delta["tool_calls"])
    tool_calls = tuple(
        ToolCall(part["id"], part["name"], part["arguments"]) for _, part in sorted(calls.items())
    )
    return Turn("".join(text), tool_calls), usage
