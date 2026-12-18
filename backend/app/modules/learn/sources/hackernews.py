"""Hacker News, through its free public Firebase API.

The top stories are read, and only well-voted ones about AI with a link to the original are
kept. The original site is the source; the discussion is listed as another source.
"""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime
from typing import Any

from app.core.config import get_settings
from app.modules.learn.sources import http
from app.modules.learn.sources.base import LearnSourceError, RawPost
from app.modules.learn.text import hostname, mentions_ai

API = "https://hacker-news.firebaseio.com/v0"
CONCURRENCY = 8


def parse_story(item: dict[str, Any] | None, min_score: int) -> RawPost | None:
    """A story worth reading, or None (a job, an Ask HN, off-topic or too few votes)."""
    if not item or item.get("type") != "story" or item.get("dead") or item.get("deleted"):
        return None
    url, title = str(item.get("url") or ""), str(item.get("title") or "").strip()
    if not url.startswith(("http://", "https://")) or not title:
        return None
    if int(item.get("score") or 0) < min_score or not mentions_ai(title):
        return None
    posted = item.get("time")
    discussion = f"https://news.ycombinator.com/item?id={item.get('id')}"
    return RawPost(
        url=url,
        title=title[:300],
        source_key="hn",
        source_name=hostname(url) or "Hacker News",
        source_kind="hn",
        published_at=datetime.fromtimestamp(int(posted), UTC) if posted else None,
        extra_sources=(("Hacker News discussion", discussion),),
    )


class HackerNewsSource:
    key = "hn"
    label = "Hacker News"

    async def fetch(self, now: datetime) -> list[RawPost]:
        settings = get_settings()
        ids = await http.get_json(f"{API}/topstories.json")
        if not isinstance(ids, list):
            raise LearnSourceError("unexpected answer for top stories")
        gate = asyncio.Semaphore(CONCURRENCY)

        async def one(story_id: int) -> RawPost | None:
            async with gate:
                try:
                    item = await http.get_json(f"{API}/item/{int(story_id)}.json")
                except LearnSourceError:
                    return None
            return parse_story(
                item if isinstance(item, dict) else None, settings.learn_hn_min_score
            )

        found = await asyncio.gather(*(one(i) for i in ids[: settings.learn_hn_top]))
        return [post for post in found if post is not None]
