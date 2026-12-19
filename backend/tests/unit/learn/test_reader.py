"""Reading pages politely: robots.txt, no paywalls, nothing private."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import pytest

from app.core.safe_http import BlockedUrlError, FetchError
from app.modules.learn import reader
from app.modules.learn.reader import Article, WebReader, is_paywalled, robots_allow


@dataclass
class Page:
    url: str
    text: str


@pytest.fixture
def web(monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    """A pretend internet: url → page text, or an exception to raise."""
    pages: dict[str, Any] = {}
    asked: list[str] = []

    async def fetch_public(url: str, **_: Any) -> Page:
        asked.append(url)
        found = pages.get(url)
        if isinstance(found, Exception):
            raise found
        if found is None:
            raise FetchError()
        return Page(url=url, text=found)

    monkeypatch.setattr(reader, "fetch_public", fetch_public)
    return {"pages": pages, "asked": asked}


ARTICLE = "<html><body><article><h1>Gemini in Sheets</h1><p>{}</p></article></body></html>"


async def test_reads_the_article_when_robots_allow(web: dict[str, Any]) -> None:
    web["pages"]["https://blog.dev/robots.txt"] = "User-agent: *\nDisallow: /private/"
    web["pages"]["https://blog.dev/post"] = ARTICLE.format("Ask Gemini for a formula. " * 5)
    article = await WebReader().read("https://blog.dev/post")
    assert article is not None
    assert article.text.startswith("Gemini in Sheets")
    assert await WebReader().read("https://blog.dev/private/x") is None
    # robots.txt is read once and remembered.
    assert web["asked"].count("https://blog.dev/robots.txt") == 1


async def test_never_reads_paywalls_blocked_or_missing_pages(web: dict[str, Any]) -> None:
    assert is_paywalled("https://www.ft.com/content/x")
    assert not is_paywalled("https://simonwillison.net/x")
    assert await WebReader().read("https://www.ft.com/content/x") is None
    assert web["asked"] == []
    web["pages"]["https://local.dev/robots.txt"] = BlockedUrlError()
    assert not await robots_allow("https://local.dev/page")
    # No robots.txt means nothing is disallowed, but a missing page reads as nothing.
    assert await robots_allow("https://open.dev/page")
    assert await WebReader().read("https://open.dev/page") is None
    assert not await robots_allow("not a url")


async def test_plain_text_readmes(web: dict[str, Any]) -> None:
    url = "https://raw.githubusercontent.com/o/tool/HEAD/README.md"
    web["pages"][url] = "---\nlicense: mit\n---\n# Tool\nRun `tool serve`."
    article = await WebReader().read(url, plain=True)
    assert article == Article(text="# Tool\nRun `tool serve`.")
