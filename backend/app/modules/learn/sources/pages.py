"""Pages without a feed: a site's index page, read for its newest dated articles.

Some sources the AI world reads first have no RSS. Each page here was checked by hand
(2026-12-19): its article links match `pattern` (as written in the page: a path or a full
address), and each article's card has a title (a heading in or around the link, or the
link's `aria-label`) and a date (a `<time datetime>`, or text like "Dec 18, 2026").

* An article without a date is skipped, so an old one is never taken for news.
* A page where nothing dated is found raises, so a redesign shows up as a failed run.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime
from urllib.parse import urljoin

from selectolax.lexbor import LexborHTMLParser, LexborNode

from app.core.config import get_settings
from app.modules.learn.sources import http
from app.modules.learn.sources.base import LearnSourceError, RawPost
from app.modules.learn.sources.feeds import parse_date

MAX_ITEMS = 12
CARD_DEPTH = 6  # how far up from a link its card (title, date) may be
HEADINGS = ("h1", "h2", "h3", "h4")
_DATE = re.compile(
    r"\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}, \d{4}\b"
)

DEV = ("software_engineering", "data_ai")


@dataclass(frozen=True)
class Page:
    key: str
    name: str
    url: str
    pattern: str  # a regex for article links, as written in the page
    groups: tuple[str, ...] = ()
    official: bool = False


PAGES: tuple[Page, ...] = (
    Page(
        "anthropic_news",
        "Anthropic",
        "https://www.anthropic.com/news",
        r"^/(news|research)/[a-z0-9-]+$",
        official=True,
    ),
    Page(
        "anthropic_engineering",
        "Anthropic Engineering",
        "https://www.anthropic.com/engineering",
        r"^/(engineering|research)/[a-z0-9-]+$",
        DEV,
        official=True,
    ),
    Page(
        "microsoft_ai",
        "Microsoft AI",
        "https://microsoft.ai/news/",
        r"^https://microsoft\.ai/news/[a-z0-9-]+/?$",
        official=True,
    ),
    Page(
        "the_batch",
        "The Batch",
        "https://www.deeplearning.ai/the-batch/",
        r"^/the-batch/issue-\d+/?$",
    ),
    # A beehiiv newsletter with no public feed: AI news in a few minutes (added 2026-12-20).
    Page(
        "the_summary_ai",
        "The Summary AI",
        "https://thesummary.ai/",
        r"^/p/[a-z0-9-]+$",
        ("everyday_work",),
    ),
)


@dataclass(frozen=True)
class IndexItem:
    url: str
    title: str
    published_at: datetime


def _clean(text: str | None) -> str:
    return " ".join((text or "").split())


def _title(link: LexborNode) -> str:
    """The article's title: a heading inside the link or around it, or the link's label."""
    heading = link.css_first(", ".join(HEADINGS))
    if heading is not None:
        return _clean(heading.text(separator=" "))
    parent = link.parent
    for _ in range(2):
        if parent is None:
            break
        if parent.tag in HEADINGS:
            return _clean(link.text(separator=" "))
        parent = parent.parent
    return _clean(link.attributes.get("aria-label"))


def _date(node: LexborNode) -> datetime | None:
    for stamp in node.css("time"):
        found = parse_date(stamp.attributes.get("datetime") or _clean(stamp.text()))
        if found is not None:
            return found
    match = _DATE.search(node.text(separator=" "))
    return parse_date(match.group(0).replace(".", "")) if match else None


class _Index:
    def __init__(self, html: str, base_url: str, pattern: str) -> None:
        self.tree = LexborHTMLParser(html)
        self.base_url = base_url
        self.pattern = re.compile(pattern)

    def article(self, link: LexborNode) -> str | None:
        """The article's full address when this link is one with a title."""
        href = (link.attributes.get("href") or "").strip()
        if not self.pattern.match(href) or not _title(link):
            return None
        return urljoin(self.base_url, href)

    def card_date(self, link: LexborNode, url: str) -> datetime | None:
        """The date on this article's card: the nearest box around the link that has a date
        and no other article in it."""
        node = link.parent
        for _ in range(CARD_DEPTH):
            if node is None:
                return None
            others = {self.article(a) for a in node.css("a[href]")} - {None, url}
            if others:
                return None
            found = _date(node)
            if found is not None:
                return found
            node = node.parent
        return None

    def items(self) -> list[IndexItem]:
        found: dict[str, IndexItem] = {}
        for link in self.tree.css("a[href]"):
            url = self.article(link)
            if url is None or url in found:
                continue
            when = self.card_date(link, url)
            if when is not None:
                found[url] = IndexItem(url=url, title=_title(link)[:300], published_at=when)
        return sorted(found.values(), key=lambda item: item.published_at, reverse=True)


def parse_index(html: str, base_url: str, pattern: str, limit: int = MAX_ITEMS) -> list[IndexItem]:
    """The page's newest dated articles, newest first."""
    return _Index(html, base_url, pattern).items()[:limit]


class PageSource:
    """One index page."""

    def __init__(self, page: Page) -> None:
        self.page = page
        self.key = f"page:{page.key}"
        self.label = page.name

    async def fetch(self, now: datetime) -> list[RawPost]:
        # An index page is no bigger than an article: the same limit as the reader's.
        body = await http.get_bytes(
            self.page.url,
            headers={"Accept": "text/html"},
            max_bytes=get_settings().learn_fetch_max_bytes,
        )
        items = parse_index(
            body.decode("utf-8", errors="replace"), self.page.url, self.page.pattern
        )
        if not items:
            raise LearnSourceError("no dated articles found on the page")
        return [
            RawPost(
                url=item.url,
                title=item.title,
                source_key=self.key,
                source_name=self.page.name,
                source_kind="feed",
                official=self.page.official,
                published_at=item.published_at,
                hint_groups=self.page.groups,
            )
            for item in items
        ]
