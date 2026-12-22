"""Chat's web searches: its own share of the day's search cap, and Daily Read always first.

Every search, Daily Read's or chat's, counts on the day's shared counter
(`websearch.calls_key`), capped at `learn_search_daily_cap` (300). Chat may search only when:

1. it has run fewer than `learn_chat_search_daily_cap` (100) searches today, and
2. today's searches so far, plus Daily Read's planned searches still to run today, plus
   `learn_chat_search_reserve` (30, for short posts' explainers and "Check for new posts"),
   stay within the cap.

Both counters are per UTC day, so they reset together (8am in Malaysia). A search sends the
model's query and nothing about the person; its results are kept for a day, so the same
search again (from anyone) costs nothing.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta

from app.core.config import get_settings
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.modules.learn.sources import websearch

log = get_logger(__name__)

HOURLY_MINUTE = 7  # `learn.collect` runs at :07 every hour
RESULTS = 5
REMEMBER_SECONDS = int(timedelta(days=1).total_seconds())


@dataclass(frozen=True)
class Result:
    title: str
    url: str
    snippet: str


def chat_calls_key(now: datetime) -> str:
    return f"learn:chat:searches:{now.date().isoformat()}"


def _cache_key(query: str) -> str:
    digest = hashlib.sha1(query.strip().lower().encode(), usedforsecurity=False).hexdigest()
    return f"learn:chat:search:{digest}"


def planned_left(now: datetime, done: set[str]) -> int:
    """Daily Read's searches still to run today: the hourly ones left in the UTC day, and
    the day's searches that haven't run yet. Professions nobody follows are counted too, so
    chat errs on the side of leaving Daily Read room."""
    runs_left = 24 - now.hour if now.minute < HOURLY_MINUTE else 23 - now.hour
    daily_left = sum(1 for search in websearch.plan(done) if search.daily)
    return len(websearch.CORE_LIGHT) * runs_left + daily_left


async def _take(now: datetime) -> bool:
    """Count one chat search on both counters if the rules allow it; nothing counted if not."""
    settings = get_settings()
    shared, mine = websearch.calls_key(now), chat_calls_key(now)
    async with get_redis().pipeline(transaction=True) as pipe:
        pipe.incr(shared)
        pipe.expire(shared, websearch.TWO_DAYS)
        pipe.incr(mine)
        pipe.expire(mine, websearch.TWO_DAYS)
        used, _, chat_used, _ = await pipe.execute()
    room = planned_left(now, await websearch.daily_done(now)) + settings.learn_chat_search_reserve
    if chat_used <= settings.learn_chat_search_daily_cap and (
        used + room <= settings.learn_search_daily_cap
    ):
        return True
    await _give_back(now)
    return False


async def _give_back(now: datetime) -> None:
    async with get_redis().pipeline(transaction=True) as pipe:
        pipe.decr(websearch.calls_key(now))
        pipe.decr(chat_calls_key(now))
        await pipe.execute()


def _results(data: object) -> list[Result]:
    rows = data.get("organic_results") if isinstance(data, dict) else None
    found: list[Result] = []
    for row in rows if isinstance(rows, list) else []:
        link = row.get("link") if isinstance(row, dict) else None
        if not isinstance(link, str) or not link.startswith(("https://", "http://")):
            continue
        found.append(Result(str(row.get("title") or link), link, str(row.get("snippet") or "")))
    return found[:RESULTS]


async def search(query: str, now: datetime) -> list[Result] | None:
    """Up to five web results for the query; None when chat may not search now."""
    if not websearch.enabled():
        return None
    redis = get_redis()
    remembered = await redis.get(_cache_key(query))
    if remembered is not None:
        return [Result(**row) for row in json.loads(remembered)]
    if not await _take(now):
        log.info("learn_chat_search_refused")
        return None
    try:
        data = await websearch.search_web(query, RESULTS)
    except Exception:  # the answer goes on without the web
        log.exception("learn_chat_search_failed")
        await _give_back(now)
        return None
    found = _results(data)
    payload = json.dumps([asdict(result) for result in found])
    await redis.set(_cache_key(query), payload, ex=REMEMBER_SECONDS)
    return found
