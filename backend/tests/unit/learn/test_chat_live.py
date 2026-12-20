"""An answer's live events: kept in a Redis stream, replayed from the start or a given id."""

from __future__ import annotations

import uuid

from app.core.redis import get_redis
from app.modules.learn.chat import live


async def _all(answer_id: uuid.UUID, after: str = "0-0") -> list[tuple[str, str, dict]]:
    return [row async for row in live.follow(answer_id, after=after, block_ms=50, idle_blocks=1)]


async def test_follow_replays_from_the_start_and_ends_at_done() -> None:
    answer_id = uuid.uuid4()
    await live.emit(answer_id, "step", {"kind": "post", "label": "Reading the post", "done": True})
    await live.emit(answer_id, "text", {"delta": "Two "})
    await live.emit(answer_id, "text", {"delta": "models."})
    await live.emit(answer_id, "done", {})
    await live.emit(answer_id, "text", {"delta": "never sent"})
    first = await _all(answer_id)
    assert [(event, data) for _, event, data in first] == [
        ("step", {"kind": "post", "label": "Reading the post", "done": True}),
        ("text", {"delta": "Two "}),
        ("text", {"delta": "models."}),
        ("done", {}),
    ]
    assert [row[1:] for row in await _all(answer_id)] == [row[1:] for row in first]
    # A reconnect carries on after the last event it saw.
    assert [row[1] for row in await _all(answer_id, after=first[1][0])] == ["text", "done"]


async def test_the_stream_expires_after_the_answer() -> None:
    answer_id = uuid.uuid4()
    await live.emit(answer_id, "done", {})
    ttl = await get_redis().ttl(live.stream_key(answer_id))
    assert 0 < ttl <= live.LIVE_TTL


async def test_follow_on_a_stream_that_never_starts_ends_quietly() -> None:
    assert await _all(uuid.uuid4()) == []
