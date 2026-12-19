"""Which Learn sources exist and which are switched on.

`LEARN_SOURCES_ENABLED` is the kill switch (feeds, pages, hn, github, hf, arxiv, web). The
web search plug-in also needs `SERPAPI_KEY`; without it, it is cleanly off.
"""

from __future__ import annotations

from app.core.config import get_settings
from app.modules.learn.sources import websearch
from app.modules.learn.sources.arxiv import ArxivSource
from app.modules.learn.sources.base import LearnSource
from app.modules.learn.sources.catalog import FEEDS
from app.modules.learn.sources.feeds import FeedSource
from app.modules.learn.sources.github import GitHubReleasesSource
from app.modules.learn.sources.hackernews import HackerNewsSource
from app.modules.learn.sources.huggingface import HuggingFacePapersSource, HuggingFaceSource
from app.modules.learn.sources.pages import PAGES, PageSource

KINDS = ("feeds", "pages", "hn", "github", "hf", "arxiv", "web")

_override: list[LearnSource] | None = None


def _builtin(kind: str) -> list[LearnSource]:
    if kind == "feeds":
        return [FeedSource(feed) for feed in FEEDS]
    if kind == "pages":
        return [PageSource(page) for page in PAGES]
    if kind == "hn":
        return [HackerNewsSource()]
    if kind == "github":
        return [GitHubReleasesSource()]
    if kind == "hf":
        return [HuggingFaceSource(), HuggingFacePapersSource()]
    if kind == "arxiv":
        return [ArxivSource()]
    if kind == "web" and websearch.enabled():
        return [websearch.WebSearchSource()]
    return []


def enabled_sources() -> list[LearnSource]:
    if _override is not None:
        return list(_override)
    allowed = set(get_settings().learn_sources_enabled)
    return [source for kind in KINDS if kind in allowed for source in _builtin(kind)]


def override(sources: list[LearnSource] | None) -> None:
    """Replace every source (tests use fakes); None restores the real ones."""
    global _override
    _override = sources
