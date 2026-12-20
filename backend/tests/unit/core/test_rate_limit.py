"""The fixed-window limiter can say how many hits a window has and when it ends."""

from __future__ import annotations

from app.core import rate_limit


async def test_count_and_resets_in() -> None:
    await rate_limit.reset("chat-test")
    await rate_limit.hit("chat-test", limit=5, window_seconds=60)
    await rate_limit.hit("chat-test", limit=5, window_seconds=60)
    assert await rate_limit.count("chat-test") == 2
    left = await rate_limit.resets_in("chat-test")
    assert left is not None
    assert 0 < left <= 60


async def test_an_unknown_key_has_no_hits_and_no_window() -> None:
    assert await rate_limit.count("never-hit") == 0
    assert await rate_limit.resets_in("never-hit") is None
