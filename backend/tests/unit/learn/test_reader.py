"""Reading pages politely (robots.txt, no paywalls), and finding official docs for labs."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import pytest

from app.core.safe_http import BlockedUrlError, FetchError
from app.modules.learn import reader
from app.modules.learn.docs import candidate_links, find_docs
from app.modules.learn.models import LearnPost
from app.modules.learn.reader import Article, WebReader, is_paywalled, robots_allow, set_reader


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


def _post(**changes: Any) -> LearnPost:
    values: dict[str, Any] = {
        "url": "https://ai.google.dev/blog/sheets",
        "title": "Gemini in Sheets",
        "source_name": "Google",
        "links": [
            {"url": "https://ai.google.dev/gemini-api/docs/quickstart", "text": "Quickstart"},
            {"url": "https://raw.githubusercontent.com/g/s/HEAD/README.md", "text": "README"},
            {"url": "https://github.com/g/s/tree/main/docs/", "text": "Docs"},
            {"url": "https://random.dev/docs/x", "text": "Elsewhere"},
            {"url": "http://ai.google.dev/docs/insecure", "text": "Insecure"},
            {"url": "https://ai.google.dev/gemini-api/docs/quickstart", "text": "Again"},
        ],
    }
    return LearnPost(**{**values, **changes})


def test_doc_links_are_official_and_ordered() -> None:
    urls = [link["url"] for link in candidate_links(_post())]
    assert urls == [
        "https://raw.githubusercontent.com/g/s/HEAD/README.md",
        "https://ai.google.dev/gemini-api/docs/quickstart",
        "https://github.com/g/s/tree/main/docs/",
    ]
    assert candidate_links(_post(links=None)) == []


class FakeReader:
    def __init__(self, pages: dict[str, str]) -> None:
        self.pages = pages

    async def read(self, url: str, *, plain: bool = False) -> Article | None:
        text = self.pages.get(url)
        return Article(text=text) if text else None


async def test_find_docs_reads_up_to_two() -> None:
    set_reader(
        FakeReader(
            {
                "https://raw.githubusercontent.com/g/s/HEAD/README.md": "short",
                "https://ai.google.dev/gemini-api/docs/quickstart": "Step one. " * 40,
                "https://github.com/g/s/tree/main/docs/": "Install it. " * 40,
            }
        )
    )
    try:
        docs = await find_docs(_post())
    finally:
        set_reader(None)
    assert [d.url for d in docs] == [
        "https://ai.google.dev/gemini-api/docs/quickstart",
        "https://github.com/g/s/tree/main/docs/",
    ]
    assert docs[0].name == "Quickstart (ai.google.dev)"
