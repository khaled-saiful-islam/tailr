"""Fixed-window rate limiting on Redis.

Used for login attempts, AI endpoints and outbound job-source requests. A
fixed window is simple and good enough at Tailr's volumes.
"""

from __future__ import annotations

from app.core.errors import RateLimitedError
from app.core.redis import get_redis


async def hit(key: str, *, limit: int, window_seconds: int) -> int:
    """Count one hit and return the count in the current window."""
    redis = get_redis()
    full_key = f"ratelimit:{key}"
    async with redis.pipeline(transaction=True) as pipe:
        pipe.incr(full_key)
        pipe.expire(full_key, window_seconds, nx=True)
        count, _ = await pipe.execute()
    return int(count)


async def enforce(key: str, *, limit: int, window_seconds: int, message: str) -> None:
    if await hit(key, limit=limit, window_seconds=window_seconds) > limit:
        raise RateLimitedError(message, details={"retry_after_seconds": window_seconds})


async def refund(key: str) -> None:
    """Take back one hit, for work that failed before it cost anything."""
    redis = get_redis()
    full_key = f"ratelimit:{key}"
    # At zero (or a window that ran out meanwhile) the key goes, never left below zero.
    if await redis.decr(full_key) <= 0:
        await redis.delete(full_key)


async def count(key: str) -> int:
    """The hits in the current window (0 when there is none)."""
    value = await get_redis().get(f"ratelimit:{key}")
    return int(value or 0)


async def resets_in(key: str) -> int | None:
    """Seconds until the current window ends; None when there is no window."""
    left = int(await get_redis().ttl(f"ratelimit:{key}"))
    return left if left > 0 else None


async def reset(key: str) -> None:
    await get_redis().delete(f"ratelimit:{key}")
