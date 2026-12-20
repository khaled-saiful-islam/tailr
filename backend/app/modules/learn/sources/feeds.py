"""RSS and Atom feeds: the curated list in `catalog.py`, one plug-in per feed.

`parse_feed` is pure and tested against real recorded feeds. The XML parser never resolves
entities or touches the network, so a hostile feed can't make it read files or call out.
A YouTube channel feed's description (`media:group/media:description`) is its summary. An
aggregator's item (`Feed.via`, e.g. Techmeme) becomes the story it links to, with the
aggregator's own page listed as another source.
"""

from __future__ import annotations

import asyncio
import re
from dataclasses import dataclass
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime

from lxml import etree

from app.core.config import get_settings
from app.core.logging import get_logger
from app.modules.learn.sources import http
from app.modules.learn.sources.base import LearnSourceError, RawPost
from app.modules.learn.sources.catalog import Feed
from app.modules.learn.sources.issues import ISSUES, Story, parse_issue
from app.modules.learn.text import bounded, hostname, mentions_ai, plain

log = get_logger(__name__)

EXCERPT_CHARS = 600
CONTENT_CHARS = 12_000
_HREF = re.compile(r"""href\s*=\s*["'](https?://[^"'\s]+)["']""", re.I)
_PUBLICATION = re.compile(r"\s*\(([^()]{2,60})\)\s*$")


@dataclass(frozen=True)
class FeedItem:
    title: str
    url: str
    published_at: datetime | None
    summary: str  # plain text (bounded like the content; cut to an excerpt where shown)
    content: str  # plain text of the full content, when the feed carries it
    origin: str = ""  # the first link in the summary to another site (an aggregator's story)


def _parser() -> etree.XMLParser:
    return etree.XMLParser(
        resolve_entities=False, no_network=True, recover=True, huge_tree=False, load_dtd=False
    )


def _local(element: etree._Element) -> str:
    tag = element.tag
    return etree.QName(tag).localname if isinstance(tag, str) else ""


def _child(element: etree._Element, *names: str) -> etree._Element | None:
    """The first child named like the first name that has one (names in priority order)."""
    children: dict[str, etree._Element] = {}
    for child in element:
        children.setdefault(_local(child), child)
    for name in names:
        if name in children:
            return children[name]
    return None


def _text(element: etree._Element | None) -> str:
    if element is None:
        return ""
    return "".join(element.itertext()).strip()


_LOOSE_FORMATS = ("%b %d, %Y %I:%M%p", "%B %d, %Y %I:%M%p", "%b %d, %Y", "%B %d, %Y")


def _loose(value: str) -> datetime | None:
    for pattern in _LOOSE_FORMATS:
        try:
            return datetime.strptime(value, pattern)
        except ValueError:
            continue
    return None


def parse_date(value: str | None) -> datetime | None:
    """ISO 8601, RFC 822, or the loose "Dec 15, 2026 2:57pm" some feeds use."""
    if not value:
        return None
    value = value.strip()
    moment: datetime | None
    try:
        moment = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        try:
            moment = parsedate_to_datetime(value)
        except (TypeError, ValueError, IndexError):
            moment = _loose(value)
    if moment is None:
        return None
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)


def _title(raw: str) -> str:
    """One line, without stray CDATA markers some feeds wrap twice."""
    text = raw.replace("<![CDATA[", "").replace("]]>", "")
    return " ".join(text.split())[:300]


def _atom_link(entry: etree._Element) -> str:
    fallback = ""
    for child in entry:
        if _local(child) != "link":
            continue
        href = (child.get("href") or "").strip()
        rel = child.get("rel") or "alternate"
        if rel == "alternate" and href:
            return href
        fallback = fallback or href
    return fallback


def _item(element: etree._Element) -> FeedItem | None:
    atom = _local(element) == "entry"
    title = _title(_text(_child(element, "title")))
    url = _atom_link(element) if atom else _text(_child(element, "link"))
    if not url and not atom:
        guid = _child(element, "guid")
        if guid is not None and (guid.get("isPermaLink") or "true") != "false":
            url = _text(guid)
    if not title or not url.startswith(("http://", "https://")):
        return None
    when = _text(_child(element, "published", "pubDate", "date", "updated", "issued"))
    summary = _text(_child(element, "summary", "description"))
    if not summary:  # YouTube keeps the description under media:group
        group = _child(element, "group")
        summary = _text(_child(group, "description")) if group is not None else ""
    content = _text(_child(element, "encoded", "content"))
    return FeedItem(
        title=title,
        url=url,
        published_at=parse_date(when),
        summary=plain(summary, CONTENT_CHARS),
        content=plain(content, CONTENT_CHARS),
        origin=_origin(summary, url),
    )


def _origin(markup: str, url: str) -> str:
    """The first link in an item's summary that leads to another site."""
    own = hostname(url)
    for link in _HREF.findall(markup):
        host = hostname(link)
        if host and host != own and not host.endswith(f".{own}"):
            return link
    return ""


def parse_feed(body: bytes) -> list[FeedItem]:
    """Items from an RSS 2.0, RSS 1.0 (RDF) or Atom document, newest first."""
    try:
        root = etree.fromstring(body, parser=_parser())
    except etree.XMLSyntaxError as error:
        raise LearnSourceError("not a valid feed") from error
    if root is None or _local(root) not in {"rss", "feed", "RDF"}:
        raise LearnSourceError("not an RSS or Atom feed")
    items = [
        parsed
        for element in root.iter()
        if _local(element) in {"item", "entry"} and (parsed := _item(element)) is not None
    ]
    floor = datetime.min.replace(tzinfo=UTC)
    return sorted(items, key=lambda item: item.published_at or floor, reverse=True)


class FeedSource:
    """One curated feed."""

    def __init__(self, feed: Feed) -> None:
        self.feed = feed
        self.key = f"feed:{feed.key}"
        self.label = feed.name

    async def fetch(self, now: datetime) -> list[RawPost]:
        body = await http.get_bytes(self.feed.url)
        items = parse_feed(body)[: get_settings().learn_items_per_feed]
        if self.feed.issues:
            return await self._stories(items[:ISSUES])
        return [
            self._post(item)
            for item in items
            if not self.feed.ai_filter or mentions_ai(item.title, item.summary)
        ]

    async def _stories(self, issues: list[FeedItem]) -> list[RawPost]:
        """Each story in these issues as its own post (`issues.py`). An issue whose page
        fails or shows no stories is logged and skipped; when every one does, the run fails,
        so a redesign shows up as a failed source."""
        pages = await asyncio.gather(
            *(http.get_bytes(issue.url) for issue in issues), return_exceptions=True
        )
        posts: list[RawPost] = []
        failure: LearnSourceError | None = None
        for issue, page in zip(issues, pages, strict=True):
            if isinstance(page, BaseException) and not isinstance(page, LearnSourceError):
                raise page
            stories = (
                []
                if isinstance(page, BaseException)
                else parse_issue(page.decode(errors="replace"))
            )
            if stories:
                posts.extend(self._story_post(issue, story) for story in stories)
                continue
            failure = (
                page
                if isinstance(page, LearnSourceError)
                else LearnSourceError("no stories found in the issue")
            )
            log.info("learn_issue_failed", feed=self.feed.key, issue=issue.url, error=str(failure))
        if not posts and failure is not None:
            raise failure
        return posts

    def _story_post(self, issue: FeedItem, story: Story) -> RawPost:
        return RawPost(
            url=story.url,
            title=story.title,
            source_key=self.key,
            source_name=hostname(story.url)[:120],
            source_kind="feed",
            published_at=issue.published_at,
            excerpt=story.summary[:EXCERPT_CHARS] or None,
            hint_groups=self.feed.groups,
            extra_sources=((self.feed.name, issue.url),),
        )

    def _post(self, item: FeedItem) -> RawPost:
        url, title, name = item.url, item.title, self.feed.name
        extra: tuple[tuple[str, str], ...] = ()
        if self.feed.via and item.origin:
            # "Headline (Publication)": the story is the publication's; ours is the listing.
            found = _PUBLICATION.search(title)
            url, extra = item.origin, ((self.feed.name, item.url),)
            name = found.group(1).strip() if found else hostname(item.origin)
            title = _PUBLICATION.sub("", title) if found else title
        return RawPost(
            url=url,
            title=title,
            source_key=self.key,
            source_name=name[:120],
            source_kind="feed",
            official=self.feed.official,
            published_at=item.published_at,
            excerpt=item.summary[:EXCERPT_CHARS] or None,
            text=bounded(item.content, CONTENT_CHARS) or None,
            hint_groups=self.feed.groups,
            extra_sources=extra,
        )
