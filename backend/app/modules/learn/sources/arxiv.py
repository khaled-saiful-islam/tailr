"""arXiv: the newest papers in cs.AI, cs.CL and cs.LG. Shown only to people building with AI."""

from __future__ import annotations

from datetime import datetime

from app.core.config import get_settings
from app.modules.learn.sources import http
from app.modules.learn.sources.base import RawPost
from app.modules.learn.sources.feeds import parse_feed

API = "https://export.arxiv.org/api/query"
CATEGORIES = "cat:cs.AI OR cat:cs.CL OR cat:cs.LG"


def to_posts(body: bytes) -> list[RawPost]:
    return [
        RawPost(
            url=item.url.replace("http://", "https://", 1),
            title=item.title,
            source_key="arxiv",
            source_name="arXiv",
            source_kind="arxiv",
            official=True,
            published_at=item.published_at,
            text=item.summary or None,
            hint_groups=("data_ai",),
        )
        for item in parse_feed(body)
    ]


class ArxivSource:
    key = "arxiv"
    label = "arXiv"

    async def fetch(self, now: datetime) -> list[RawPost]:
        body = await http.get_bytes(
            API,
            params={
                "search_query": CATEGORIES,
                "sortBy": "submittedDate",
                "sortOrder": "descending",
                "max_results": get_settings().learn_arxiv_max,
            },
        )
        return to_posts(body)
