"""Web search through SerpAPI's Google News engine, on only when `SERPAPI_KEY` is set.

What is searched, and how often:
* Core AI news, the heart of the AI world: `CORE_LIGHT` every hour, over the last 12 hours
  (a big release shows up within the hour), and `CORE_DEEP` once a day, over two days.
  "Check for new posts" collects too (when the last collect is over 10 minutes old), so each
  check runs `CORE_LIGHT` again.
* The own searches (`professions.py`) of each profession group someone follows, once a day:
  `LEARN_SEARCH_QUERIES_PER_GROUP` of them per group.
Google News gives dated results (`iso_date`); `when:12h` / `when:2d` keeps them fresh.

Budget. The SerpAPI plan is 30,000 searches a month, shared with two other apps:
    core light    3 queries x 24 runs  =  72 a day (+3 per "Check for new posts")
    core deep    15 queries x 1 run    =  15 a day
    professions  43 groups x 2 queries =  86 a day at most (only groups someone follows)
    total                              ~ 173 a day ~ 5,200 a month (about 17% of the plan)
`LEARN_SEARCH_DAILY_CAP` (300 a day: at most 9,000 a month, 30% of the plan) is the hard
stop. When it bites, the order above is the order of priority.

Each run reserves its searches against the cap up front and gives back what it didn't run.
A daily search is marked done for the day once it has run, answered or refused, so a query
the service refuses isn't asked again every hour. One that failed only for now (no answer, a
5xx, too many requests), a run that fails before searching, and searches the cap cuts short
are left for the next hour.

Privacy: every query comes from the fixed lists here and in `professions.py`. Nothing from
anyone's CV, settings or topics is ever sent to the search service.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from app.core.config import get_settings
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.modules.learn.professions import GROUPS
from app.modules.learn.sources import http
from app.modules.learn.sources.base import LearnSourceError, RawPost, has_readers
from app.modules.learn.sources.feeds import parse_date
from app.modules.learn.text import hostname, site_key

log = get_logger(__name__)

API = "https://serpapi.com/search.json"
CONCURRENCY = 4
CORE_RESULTS = 10  # Google News answers about 60 per query, most relevant first
GROUP_RESULTS = 5
NO_RESULTS = "hasn't returned any results"
TWO_DAYS = int(timedelta(days=2).total_seconds())

# Hourly: the queries that catch the biggest news first.
CORE_LIGHT: tuple[str, ...] = (
    "new AI model released",
    'OpenAI OR Anthropic OR "Google DeepMind" announces',
    "open-weight AI model release",
)
# Daily: the rest of the AI world.
CORE_DEEP: tuple[str, ...] = (
    "frontier AI model launch",
    "Meta OR xAI OR Mistral OR DeepSeek OR Qwen new AI model",
    "AI agents launch",
    "AI coding assistant update",
    'Claude Code OR Codex OR Cursor OR "GitHub Copilot" new feature',
    "ChatGPT OR Gemini OR Claude new feature",
    "AI benchmark results new model",
    "AI evaluation research",
    "AI research breakthrough",
    "AI safety research findings",
    "AI regulation takes effect",
    "EU AI Act obligations",
    "AI video OR image generation model release",
    "AI inference chips announcement",
    "Hugging Face open source AI release",
)

# Press-release wires: vendor marketing, never the heart of a story.
PRESS_WIRES = frozenset(
    {
        "prnewswire.com",
        "globenewswire.com",
        "businesswire.com",
        "einpresswire.com",
        "accessnewswire.com",
        "newswire.com",
        "prweb.com",
        "openpr.com",
        "newsfilecorp.com",
    }
)


@dataclass(frozen=True)
class Search:
    query: str
    window: str  # Google News `when:` operator: 12h or 2d
    hint: tuple[str, ...]  # profession groups the results likely serve
    limit: int
    daily: bool = False  # once a day, else every hour

    @property
    def key(self) -> str:
        """Names a daily search in the day's set of searches done."""
        return f"{','.join(self.hint)}|{self.query}"


def enabled() -> bool:
    return bool(get_settings().serpapi_key)


def _when(row: dict[str, Any]) -> datetime | None:
    """`iso_date` when given, else Google News's "12/18/2026, 08:10 PM, +0000 UTC"."""
    found = parse_date(row.get("iso_date"))
    if found is not None:
        return found
    raw = str(row.get("date") or "").removesuffix(" UTC").strip()
    try:
        return datetime.strptime(raw, "%m/%d/%Y, %I:%M %p, %z").astimezone(UTC)
    except ValueError:
        return None


def _rows(results: list[Any]) -> list[dict[str, Any]]:
    """News rows, with story clusters (a highlight and its stories) opened up."""
    rows: list[dict[str, Any]] = []
    for result in results:
        if not isinstance(result, dict):
            continue
        if "highlight" in result or "stories" in result:
            highlight = result.get("highlight")
            rows += [highlight] if isinstance(highlight, dict) else []
            rows += [s for s in result.get("stories") or [] if isinstance(s, dict)]
        else:
            rows.append(result)
    return rows


def _post(row: dict[str, Any], hint: tuple[str, ...]) -> RawPost | None:
    url, title = str(row.get("link") or ""), str(row.get("title") or "").strip()
    host = hostname(url)
    if not url.startswith(("http://", "https://")) or not title or host in PRESS_WIRES:
        return None
    source = row.get("source")
    name = str(source.get("name") or "").strip() if isinstance(source, dict) else ""
    return RawPost(
        url=url,
        title=title[:300],
        source_key=site_key("web", host),
        source_name=(name or host)[:120],
        source_kind="web",
        published_at=_when(row),
        hint_groups=hint,
    )


def parse_results(data: Any, hint: tuple[str, ...], *, limit: int) -> list[RawPost]:
    if not isinstance(data, dict):
        raise LearnSourceError("unexpected search answer")
    error = str(data.get("error") or "")
    if error and NO_RESULTS not in error:
        raise LearnSourceError(error[:200])
    posts = [post for row in _rows(data.get("news_results") or []) if (post := _post(row, hint))]
    return posts[:limit]


def calls_key(now: datetime) -> str:
    return f"learn:search:calls:{now.date().isoformat()}"


def _done_key(now: datetime) -> str:
    return f"learn:search:daily_done:{now.date().isoformat()}"


async def daily_done(now: datetime) -> set[str]:
    """The daily searches that already ran today."""
    members = await get_redis().smembers(_done_key(now))
    return {key.decode() if isinstance(key, bytes) else key for key in members}


async def _reserve(now: datetime, wanted: int) -> int:
    """Count this run's searches against today's cap, up front so the cap is spent in order
    of priority; how many of them fit. `_settle` gives back what didn't run."""
    key = calls_key(now)
    async with get_redis().pipeline(transaction=True) as pipe:
        pipe.incrby(key, wanted)
        pipe.expire(key, TWO_DAYS)
        used, _ = await pipe.execute()
    used_before = int(used) - wanted
    return max(0, min(wanted, get_settings().learn_search_daily_cap - used_before))


async def spend_one(now: datetime) -> bool:
    """Count one search made outside the hourly runs (a short post's explainer) against
    today's cap; False, and nothing counted, when the day's searches are spent."""
    if await _reserve(now, 1):
        return True
    await get_redis().decrby(calls_key(now), 1)
    return False


async def search_web(query: str, results: int) -> Any:
    """Google's web results (not News) for the query: reports, guides and pages of record."""
    return await http.get_json(
        API,
        params={
            "engine": "google",
            "q": query,
            "num": str(results),
            "gl": "us",
            "hl": "en",
            "api_key": get_settings().serpapi_key,
        },
    )


async def _settle(now: datetime, reserved: int, ran: list[Search], again: set[str]) -> None:
    """Give back the searches reserved but not run, and mark the daily ones that ran done,
    except those to ask `again` (they failed only for now)."""
    done = [search.key for search in ran if search.daily and search.key not in again]
    async with get_redis().pipeline(transaction=True) as pipe:
        if reserved > len(ran):
            pipe.decrby(calls_key(now), reserved - len(ran))
        if done:
            pipe.sadd(_done_key(now), *done)
            pipe.expire(_done_key(now), TWO_DAYS)
        await pipe.execute()


def plan(done: set[str], followed: frozenset[str] | None = None) -> list[Search]:
    """This run's searches, in order of priority: the hourly ones, then the day's searches
    that haven't run yet today (a profession's only when someone follows it)."""
    searches = [Search(query, "12h", (), CORE_RESULTS) for query in CORE_LIGHT]
    daily = [Search(query, "2d", (), CORE_RESULTS, daily=True) for query in CORE_DEEP]
    per_group = get_settings().learn_search_queries_per_group
    for group in GROUPS:
        if not has_readers((group.key,), followed):
            continue
        daily += [
            Search(query, "2d", (group.key,), GROUP_RESULTS, daily=True)
            for query in group.searches[:per_group]
        ]
    return searches + [search for search in daily if search.key not in done]


class WebSearchSource:
    key = "web"
    label = "Web search"

    def __init__(self, followed: frozenset[str] | None = None) -> None:
        self.followed = followed

    async def search(self, search: Search) -> Any:
        return await http.get_json(
            API,
            params={
                "engine": "google_news",
                "q": f"{search.query} when:{search.window}",
                "gl": "us",
                "hl": "en",
                "api_key": get_settings().serpapi_key,
            },
        )

    async def fetch(self, now: datetime) -> list[RawPost]:
        if not enabled():
            return []
        searches = plan(await daily_done(now), self.followed)
        allowed = await _reserve(now, len(searches))
        ran: list[Search] = []
        again: set[str] = set()
        try:
            return await self._run(searches[:allowed], ran, again)
        finally:
            await _settle(now, len(searches), ran, again)

    async def _run(
        self, searches: list[Search], ran: list[Search], again: set[str]
    ) -> list[RawPost]:
        """Every search, a few at a time; each one that starts is added to `ran`, and each
        that failed only for now to `again`."""
        gate = asyncio.Semaphore(CONCURRENCY)

        async def one(search: Search) -> list[RawPost]:
            async with gate:
                ran.append(search)
                try:
                    data = await self.search(search)
                    return parse_results(data, search.hint, limit=search.limit)
                except LearnSourceError as error:
                    log.info("learn_search_failed", query=search.query, error=str(error))
                    if error.transient:
                        again.add(search.key)
                    return []

        # All of them finish before an unexpected error is raised, so `ran` is complete.
        batches = await asyncio.gather(
            *(one(search) for search in searches), return_exceptions=True
        )
        posts: list[RawPost] = []
        for batch in batches:
            if isinstance(batch, BaseException):
                raise batch
            posts += batch
        return posts
