"""Web search (Brave Search API), on only when `WEB_SEARCH_API_KEY` is set.

Budget "Mixed": once a day a deep set of searches per profession group, and every hour one
light search per group to catch big updates. A daily cap across all of it keeps the bill
inside the budget.

Privacy: every query comes from the fixed profession-group list (`professions.py`). Nothing
from anyone's CV, settings or topics is ever sent to the search service.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
from typing import Any

from app.core.config import get_settings
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.modules.learn.professions import GROUPS, ProfessionGroup
from app.modules.learn.sources import http
from app.modules.learn.sources.base import LearnSourceError, RawPost
from app.modules.learn.text import hostname

log = get_logger(__name__)

CONCURRENCY = 4
RESULTS_PER_QUERY = 10
DEEP_SUFFIXES = ("", "how to use", "tutorial")


def enabled() -> bool:
    return bool(get_settings().web_search_api_key)


def light_query(group: ProfessionGroup) -> str:
    return group.searches[0]


def deep_queries(group: ProfessionGroup, limit: int) -> list[str]:
    queries = [
        f"{search} {suffix}".strip() for suffix in DEEP_SUFFIXES for search in group.searches
    ]
    return list(dict.fromkeys(queries))[:limit]


def _age(value: Any, now: datetime) -> datetime | None:
    """Brave gives `page_age` (ISO) on most results, and a relative `age` otherwise."""
    if isinstance(value, str) and value[:4].isdigit():
        try:
            moment = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
        return moment if moment.tzinfo else moment.replace(tzinfo=now.tzinfo)
    return None


def parse_results(data: Any, group: ProfessionGroup, now: datetime) -> list[RawPost]:
    if not isinstance(data, dict):
        raise LearnSourceError("unexpected search answer")
    results = data.get("results")
    if results is None:
        results = (data.get("web") or {}).get("results")
    posts = []
    for result in results or []:
        if not isinstance(result, dict):
            continue
        url, title = str(result.get("url") or ""), str(result.get("title") or "").strip()
        if not url.startswith(("http://", "https://")) or not title:
            continue
        posts.append(
            RawPost(
                url=url,
                title=title[:300],
                source_key="web",
                source_name=hostname(url),
                source_kind="web",
                published_at=_age(result.get("page_age"), now),
                excerpt=str(result.get("description") or "")[:600] or None,
                hint_groups=(group.key,),
            )
        )
    return posts


async def _take_call(now: datetime) -> bool:
    """Count one search against today's cap; False once the cap is reached."""
    redis = get_redis()
    key = f"learn:search:calls:{now.date().isoformat()}"
    used = int(await redis.incr(key))
    await redis.expire(key, int(timedelta(days=2).total_seconds()))
    return used <= get_settings().learn_search_daily_cap


async def _deep_due(group: ProfessionGroup, now: datetime) -> bool:
    key = f"learn:search:deep:{group.key}:{now.date().isoformat()}"
    return bool(await get_redis().set(key, "1", nx=True, ex=int(timedelta(days=2).total_seconds())))


class WebSearchSource:
    key = "web"
    label = "Web search"

    async def search(self, query: str, freshness: str) -> Any:
        settings = get_settings()
        return await http.get_json(
            settings.web_search_url,
            params={"q": query, "count": RESULTS_PER_QUERY, "freshness": freshness},
            headers={"X-Subscription-Token": settings.web_search_api_key},
        )

    async def fetch(self, now: datetime) -> list[RawPost]:
        if not enabled():
            return []
        limit = get_settings().learn_deep_queries_per_group
        plan: list[tuple[ProfessionGroup, str, str]] = []
        for group in GROUPS:
            plan.append((group, light_query(group), "pd"))
            if await _deep_due(group, now):
                plan += [(group, query, "pw") for query in deep_queries(group, limit)]
        gate = asyncio.Semaphore(CONCURRENCY)

        async def one(group: ProfessionGroup, query: str, freshness: str) -> list[RawPost]:
            async with gate:
                if not await _take_call(now):
                    return []
                try:
                    return parse_results(await self.search(query, freshness), group, now)
                except LearnSourceError as error:
                    log.info("learn_search_failed", group=group.key, error=str(error))
                    return []

        batches = await asyncio.gather(*(one(*step) for step in plan))
        return [post for batch in batches for post in batch]
