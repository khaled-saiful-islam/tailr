"""Read a post's text from its page, politely and safely.

* robots.txt is respected (cached a day per site).
* Known paywalled sites and anything behind a login are not read; a page with too little
  readable text counts as unreadable.
* Pages go through `core.safe_http`, which refuses private addresses and caps the size.
* Only the readable text needed to summarise (bounded) and a few doc links are kept.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.core.safe_http import BlockedUrlError, fetch_public
from app.modules.learn.sources.http import user_agent
from app.modules.learn.text import bounded, hostname, readable, strip_front_matter

log = get_logger(__name__)

ROBOTS_TTL_SECONDS = 24 * 3600
ROBOTS_MAX_BYTES = 200_000
ROBOTS_AGENT = "Tailr-Learn"

# Sites whose articles sit behind a paywall or a login: never scraped.
PAYWALLED = frozenset(
    {
        "nytimes.com",
        "wsj.com",
        "ft.com",
        "bloomberg.com",
        "economist.com",
        "theinformation.com",
        "washingtonpost.com",
        "businessinsider.com",
        "hbr.org",
        "thetimes.co.uk",
        "barrons.com",
        "linkedin.com",
        "x.com",
        "twitter.com",
        "facebook.com",
        "instagram.com",
        "reddit.com",
    }
)


@dataclass(frozen=True)
class Article:
    text: str
    links: list[dict[str, str]] = field(default_factory=list)


class Reader(Protocol):
    async def read(self, url: str, *, plain: bool = False) -> Article | None: ...


def is_paywalled(url: str) -> bool:
    host = hostname(url)
    return any(host == site or host.endswith(f".{site}") for site in PAYWALLED)


async def _robots_text(origin: str) -> str:
    redis = get_redis()
    key = f"learn:robots:{origin}"
    cached = await redis.get(key)
    if cached is not None:
        return cached.decode() if isinstance(cached, bytes) else str(cached)
    try:
        page = await fetch_public(
            f"{origin}/robots.txt",
            headers={"User-Agent": user_agent()},
            timeout_seconds=10,
            max_bytes=ROBOTS_MAX_BYTES,
        )
        text = page.text
    except BlockedUrlError:
        text = "User-agent: *\nDisallow: /"
    except AppError:
        text = ""  # no robots.txt (or unreachable): nothing is disallowed
    await redis.set(key, text, ex=ROBOTS_TTL_SECONDS)
    return text


async def robots_allow(url: str) -> bool:
    parts = urlsplit(url)
    if not parts.scheme or not parts.hostname:
        return False
    parser = RobotFileParser()
    parser.parse((await _robots_text(f"{parts.scheme}://{parts.netloc}")).splitlines())
    return parser.can_fetch(ROBOTS_AGENT, url)


class WebReader:
    async def read(self, url: str, *, plain: bool = False) -> Article | None:
        settings = get_settings()
        if is_paywalled(url):
            return None
        try:
            if not await robots_allow(url):
                log.info("learn_robots_disallow", host=hostname(url))
                return None
            page = await fetch_public(
                url,
                headers={"User-Agent": user_agent()},
                max_bytes=settings.learn_fetch_max_bytes,
            )
        except AppError as error:
            log.info("learn_read_failed", host=hostname(url), error=error.code)
            return None
        if plain:
            return Article(
                text=bounded(strip_front_matter(page.text), settings.learn_text_max_chars)
            )
        text, links = readable(page.text, page.url, settings.learn_text_max_chars)
        return Article(text=text, links=links)


_reader: Reader | None = None


def get_reader() -> Reader:
    global _reader
    if _reader is None:
        _reader = WebReader()
    return _reader


def set_reader(reader: Reader | None) -> None:
    """Swap the reader (tests use a fake that never touches the network)."""
    global _reader
    _reader = reader
