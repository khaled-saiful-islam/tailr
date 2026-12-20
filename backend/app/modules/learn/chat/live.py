"""An answer's live events, kept in a Redis stream so a page can follow it, leave, and
come back to replay it from the start (or carry on after the last event it saw).

Events: `step {kind, label, done}`, `text {delta}`, `sources {sources}`,
`follow_ups {questions}`, then `done {}` or `failed {message}`. The stream expires
`LIVE_TTL` seconds after the last event; by then the answer is saved in Postgres.
"""

from __future__ import annotations

import json
import uuid
from collections.abc import AsyncIterator
from typing import Any, cast

from app.core.redis import get_redis

LIVE_TTL = 600
ENDS = frozenset({"done", "failed"})


def stream_key(answer_id: uuid.UUID) -> str:
    return f"learn:chat:live:{answer_id}"


async def emit(answer_id: uuid.UUID, event: str, data: dict[str, Any]) -> None:
    key = stream_key(answer_id)
    async with get_redis().pipeline(transaction=True) as pipe:
        pipe.xadd(key, {"event": event, "data": json.dumps(data)})
        pipe.expire(key, LIVE_TTL)
        await pipe.execute()


async def follow(
    answer_id: uuid.UUID, *, after: str = "0-0", block_ms: int = 15_000, idle_blocks: int = 4
) -> AsyncIterator[tuple[str, str, dict[str, Any]]]:
    """(stream id, event, data) after `after`, until `done` or `failed`, or until
    `idle_blocks` waits in a row bring nothing (the writer stopped, or never started)."""
    key, last, idle = stream_key(answer_id), after, 0
    redis = get_redis()
    while idle < idle_blocks:
        rows = cast(
            list[tuple[str, list[tuple[str, dict[str, str]]]]],
            await redis.xread({key: last}, block=block_ms, count=100),
        )
        if not rows:
            idle += 1
            continue
        idle = 0
        for _, entries in rows:
            for entry_id, fields in entries:
                last = str(entry_id)
                event = str(fields.get("event", ""))
                yield last, event, json.loads(fields.get("data") or "{}")
                if event in ENDS:
                    return
