"""A short post's explainer reads more reports of the same story, found by one web search."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator

import httpx
import pytest
import respx

from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.redis import get_redis
from app.modules.learn import more_reports
from app.modules.learn.models import LearnPost
from app.modules.learn.sources import http, websearch

POST_URL = "https://github.com/acme/evals"
TITLE = "Acme Evals 2 scores agents on real tasks"
RESULTS = {
    "organic_results": [
        {"link": POST_URL, "title": "The post itself"},
        {"link": "https://news.ycombinator.com/item?id=1", "title": "A discussion"},
        {"link": "https://www.youtube.com/watch?v=abc", "title": "A video"},
        {"link": "https://acme.dev/blog/evals-2?utm_source=x", "title": "Acme", "source": "Acme"},
        {"link": "https://acme.dev/blog/evals-2", "title": "The same page again"},
        {"link": "ftp://old.example.com/evals", "title": "Not a web page"},
        {"link": "https://batch.dev/acme-evals", "title": "The Batch"},
    ]
}


def _post() -> LearnPost:
    return LearnPost(id=uuid.uuid4(), url=POST_URL, title=TITLE, source_name="GitHub")


@pytest.fixture(autouse=True)
async def fresh_client() -> AsyncIterator[None]:
    http.set_client(None)
    yield
    http.set_client(None)


@pytest.fixture
def searching(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "serpapi_key", "test-key")
    monkeypatch.setattr(get_settings(), "learn_search_daily_cap", 1_000)


async def test_nothing_is_searched_without_a_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "serpapi_key", "")
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get(websearch.API).respond(json=RESULTS)
        assert await more_reports.links(_post()) == []
    assert not route.called


async def test_it_searches_the_title_and_keeps_other_web_pages(searching: None) -> None:
    with respx.mock() as mock:
        route = mock.get(websearch.API).respond(json=RESULTS)
        found = await more_reports.links(_post())
    # Not the post, a discussion, a video, a page twice or a link that isn't a web page.
    assert found == [
        {"name": "Acme", "url": "https://acme.dev/blog/evals-2"},
        {"name": "batch.dev", "url": "https://batch.dev/acme-evals"},
    ]
    params = dict(route.calls[0].request.url.params)
    # The post's title and nothing about the reader.
    assert params["q"] == TITLE
    assert params["engine"] == "google"


async def test_a_post_is_searched_once_and_remembered(searching: None) -> None:
    post = _post()
    with respx.mock() as mock:
        route = mock.get(websearch.API).respond(json=RESULTS)
        first = await more_reports.links(post)
        again = await more_reports.links(post)
    assert again == first
    assert route.call_count == 1


async def test_the_search_counts_against_the_days_cap(
    searching: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls = websearch.calls_key(utcnow())
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get(websearch.API).respond(json=RESULTS)
        await more_reports.links(_post())
        assert int(await get_redis().get(calls) or 0) == 1

        monkeypatch.setattr(get_settings(), "learn_search_daily_cap", 1)
        assert await more_reports.links(_post()) == []  # the day's searches are spent
    assert route.call_count == 1
    assert int(await get_redis().get(calls) or 0) == 1  # the refused one is given back


async def test_a_failed_search_finds_nothing_and_is_tried_again_later(searching: None) -> None:
    post = _post()
    with respx.mock() as mock:
        route = mock.get(websearch.API).mock(
            side_effect=[httpx.Response(503), httpx.Response(200, json=RESULTS)]
        )
        assert await more_reports.links(post) == []
        assert len(await more_reports.links(post)) == 2
    assert route.call_count == 2


def test_a_page_the_reader_can_read_is_mostly_latin_letters() -> None:
    assert more_reports.readable("OpenAI released v3.70.0 of its Python library today.")
    assert more_reports.readable("Versi baharu perpustakaan Python OpenAI telah dikeluarkan.")
    assert not more_reports.readable(
        "クリスタルメソッド株式会社は、OpenAIの新しいSDKについて解説します。"
    )
    assert not more_reports.readable("12345 !!! ...")
