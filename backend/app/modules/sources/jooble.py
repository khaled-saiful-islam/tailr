"""Jooble Malaysia: the official job search API (https://my.jooble.org/api/about).

It gathers jobs from company career pages and other job sites. It gives only the start of
each ad (about 300 characters), so its jobs are marked `short_ad`: their match is rough, and
an application needs the full ad pasted first. Jooble's web pages are off limits to
automatic access, so Tailr never reads them and always links to them instead.

The free key allows 100 searches a day, counted here per UTC day like Jooble does.
"""

from __future__ import annotations

import re
from datetime import UTC, datetime, timedelta
from typing import Any

from app.core import rate_limit
from app.core.clock import utcnow
from app.core.config import get_settings
from app.modules.sources import http
from app.modules.sources.base import JobCard, JobDetail, JobRef, SearchQuery, SourceError
from app.modules.sources.salary import parse_salary
from app.modules.sources.text import clean, html_to_text

SEARCH_URL = "https://my.jooble.org/api/{key}"
# Jooble can't filter by date and mixes in older jobs, so ask for many and keep the recent.
PAGE_SIZE = 100
MAX_URL = 500
TWO_DAYS = int(timedelta(days=2).total_seconds())
_TYPES = {
    "full-time": "full_time",
    "part-time": "part_time",
    "temporary": "contract",
    "contract": "contract",
    "internship": "internship",
}
_LEADING = re.compile(r"^[\s.,;:)\u2026]+")
_TRAILING = re.compile(r"[\s.,;:(\u2026]+$")


def _snippet(raw: str | None) -> str | None:
    """The start of the ad as plain text, with an ellipsis wherever Jooble cut it."""
    text = (clean(html_to_text(raw)) or "").replace("...", "\u2026")
    body = _TRAILING.sub("", _LEADING.sub("", text))
    if not body:
        return None
    return f"{'\u2026' if text.startswith('\u2026') else ''}{body}\u2026"


def _updated(value: object) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        moment = datetime.fromisoformat(value)
    except ValueError:
        return None
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)


def _card(job: dict[str, Any]) -> JobCard | None:
    title, company = clean(html_to_text(job.get("title"))), clean(job.get("company"))
    link = str(job.get("link") or "")
    if not job.get("id") or not title or not company or not link.startswith("https://"):
        return None
    salary_text = clean(job.get("salary"))
    salary = parse_salary(salary_text)
    return JobCard(
        source="jooble",
        external_id=str(job["id"]),
        url=link if len(link) <= MAX_URL else link.split("?")[0],
        title=title,
        company=company,
        location=clean(job.get("location")),
        posted_at=_updated(job.get("updated")),
        salary_text=salary_text,
        salary_min=salary.minimum if salary else None,
        salary_max=salary.maximum if salary else None,
        employment_type=_TYPES.get(str(job.get("type") or "").strip().lower()),
        snippet=_snippet(job.get("snippet")),
        short_ad=True,
    )


def parse_search(payload: dict[str, Any]) -> list[JobCard]:
    rows = [job for job in payload.get("jobs") or [] if isinstance(job, dict)]
    return [card for card in map(_card, rows) if card is not None]


async def _count_search() -> None:
    cap = get_settings().jooble_daily_cap
    key = f"jooble:day:{utcnow().date().isoformat()}"
    if await rate_limit.hit(key, limit=cap, window_seconds=TWO_DAYS) > cap:
        await rate_limit.refund(key)
        raise SourceError("jooble", "today's searches are used up", retryable=False)


class JoobleSource:
    key = "jooble"
    label = "Jooble"

    async def search(self, query: SearchQuery) -> list[JobCard]:
        await _count_search()
        response = await http.fetch(
            self.key,
            "POST",
            SEARCH_URL.format(key=get_settings().jooble_api_key),
            json={
                "keywords": query.keywords,
                "location": query.location,
                "page": "1",
                "ResultOnPage": str(PAGE_SIZE),
            },
            headers={"User-Agent": "job-search-client/1.0", "Accept": "application/json"},
        )
        try:
            payload = response.json()
        except ValueError as error:
            raise SourceError(self.key, "search answer was not JSON") from error
        cutoff = utcnow() - timedelta(days=query.freshness_days)
        cards = parse_search(payload if isinstance(payload, dict) else {})
        recent = [card for card in cards if card.posted_at and card.posted_at >= cutoff]
        return recent[: query.limit]

    async def details(self, ref: JobRef) -> JobDetail:
        raise SourceError(self.key, "only short ads are available", retryable=False)
