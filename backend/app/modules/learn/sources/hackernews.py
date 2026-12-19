"""Hacker News, through Algolia's free public search API (checked 2026-12-19).

One call a run: every story of the last 24 hours with at least `LEARN_HN_MIN_SCORE` points.
Stories about AI are kept, and so is any story voted past `ANY_TOPIC_POINTS` whatever its
title says (a new model's name is rarely a word we know); the AI assessment drops the ones
that aren't about AI. Only stories that link out are kept: the original site is the source,
the discussion is listed as another source, and the post is keyed by site, so no one site
fills an edition through Hacker News.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

from app.core.config import get_settings
from app.core.logging import get_logger
from app.modules.learn.sources import http
from app.modules.learn.sources.base import LearnSourceError, RawPost
from app.modules.learn.text import hostname, mentions_ai, site_key

log = get_logger(__name__)

API = "https://hn.algolia.com/api/v1/search_by_date"
WINDOW = timedelta(hours=24)
PAGE_SIZE = 200
ANY_TOPIC_POINTS = 300
DISCUSSION = "https://news.ycombinator.com/item?id="


def _post(hit: dict[str, Any], min_points: int) -> RawPost | None:
    url, title = str(hit.get("url") or ""), str(hit.get("title") or "").strip()
    if not url.startswith(("http://", "https://")) or not title:
        return None
    points = int(hit.get("points") or 0)
    if points < min_points:
        return None
    if not mentions_ai(title) and points < max(ANY_TOPIC_POINTS, min_points):
        return None
    posted = hit.get("created_at_i")
    host = hostname(url)
    return RawPost(
        url=url,
        title=title[:300],
        source_key=site_key("hn", host),
        source_name=host or "Hacker News",
        source_kind="hn",
        published_at=datetime.fromtimestamp(int(posted), UTC) if posted else None,
        excerpt=f"{points} points and {int(hit.get('num_comments') or 0)} comments on Hacker News.",
        extra_sources=(("Hacker News discussion", f"{DISCUSSION}{hit.get('objectID')}"),),
    )


def parse_hits(data: Any, min_points: int) -> list[RawPost]:
    hits = data.get("hits") if isinstance(data, dict) else None
    if not isinstance(hits, list):
        raise LearnSourceError("unexpected answer for stories")
    return [post for hit in hits if isinstance(hit, dict) and (post := _post(hit, min_points))]


class HackerNewsSource:
    key = "hn"
    label = "Hacker News"

    async def fetch(self, now: datetime) -> list[RawPost]:
        min_points = get_settings().learn_hn_min_score
        since = int((now - WINDOW).timestamp())
        data = await http.get_json(
            API,
            params={
                "tags": "story",
                "numericFilters": f"created_at_i>{since},points>={min_points}",
                "hitsPerPage": PAGE_SIZE,
            },
        )
        hits = data.get("hits") if isinstance(data, dict) else None
        if isinstance(hits, list) and len(hits) >= PAGE_SIZE:
            # One page is all that is asked for: a full one means stories were left out.
            log.warning("learn_hn_page_full", hits=len(hits), total=data.get("nbHits"))
        return parse_hits(data, min_points)
