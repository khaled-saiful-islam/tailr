"""Which Learn sources exist and which are switched on.

`LEARN_SOURCES_ENABLED` is the kill switch (feeds, pages, hn, github, hf, arxiv, web). The
web search plug-in also needs `SERPAPI_KEY`; without it, it is cleanly off.

Reading a post costs AI, so sources only for professions nobody follows are left out
(`followed`, from everyone's Daily Read settings). They start the hour after someone does.
"""

from __future__ import annotations

from app.core.config import get_settings
from app.modules.learn.sources import websearch
from app.modules.learn.sources.arxiv import ArxivSource
from app.modules.learn.sources.base import LearnSource, has_readers
from app.modules.learn.sources.catalog import FEEDS
from app.modules.learn.sources.feeds import FeedSource
from app.modules.learn.sources.github import DEV_GROUPS, GitHubReleasesSource
from app.modules.learn.sources.hackernews import HackerNewsSource
from app.modules.learn.sources.huggingface import HuggingFacePapersSource, HuggingFaceSource
from app.modules.learn.sources.pages import PAGES, PageSource

KINDS = ("feeds", "pages", "hn", "github", "hf", "arxiv", "web")

# Whole plug-ins that serve only the people who build with AI.
_KIND_GROUPS: dict[str, tuple[str, ...]] = {
    "github": DEV_GROUPS,
    "hf": ("data_ai",),
    "arxiv": ("data_ai",),
}

_override: list[LearnSource] | None = None


def _builtin(kind: str, followed: frozenset[str] | None) -> list[LearnSource]:
    if not has_readers(_KIND_GROUPS.get(kind, ()), followed):
        return []
    if kind == "feeds":
        return [FeedSource(feed) for feed in FEEDS if has_readers(feed.groups, followed)]
    if kind == "pages":
        return [PageSource(page) for page in PAGES if has_readers(page.groups, followed)]
    if kind == "hn":
        return [HackerNewsSource()]
    if kind == "github":
        return [GitHubReleasesSource()]
    if kind == "hf":
        return [HuggingFaceSource(), HuggingFacePapersSource()]
    if kind == "arxiv":
        return [ArxivSource()]
    if kind == "web" and websearch.enabled():
        return [websearch.WebSearchSource(followed)]
    return []


def enabled_sources(followed: frozenset[str] | None = None) -> list[LearnSource]:
    """The sources switched on; given the groups people follow, only those with readers."""
    if _override is not None:
        return list(_override)
    allowed = set(get_settings().learn_sources_enabled)
    return [source for kind in KINDS if kind in allowed for source in _builtin(kind, followed)]


def override(sources: list[LearnSource] | None) -> None:
    """Replace every source (tests use fakes); None restores the real ones."""
    global _override
    _override = sources
