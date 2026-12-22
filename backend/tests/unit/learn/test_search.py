"""Web search through SerpAPI's Google News: fixed queries only, dated results, a daily cap."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import pytest
import respx
from redis.asyncio import Redis

from app.core.config import get_settings
from app.modules.learn.professions import GROUPS
from app.modules.learn.sources import http, websearch
from app.modules.learn.sources.base import LearnSourceError

FIXTURES = Path(__file__).parents[2] / "fixtures" / "learn"
NOW = datetime(2026, 12, 19, 6, 0, tzinfo=UTC)
ALLOWED = {
    *websearch.CORE_LIGHT,
    *websearch.CORE_DEEP,
    *(search for group in GROUPS for search in group.searches),
}


@pytest.fixture(autouse=True)
async def fresh_client() -> AsyncIterator[None]:
    http.set_client(None)
    yield
    http.set_client(None)


@pytest.fixture
def searching(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, str]]:
    """Search switched on with a test key; every request's parameters are recorded."""
    monkeypatch.setattr(get_settings(), "serpapi_key", "test-key")
    monkeypatch.setattr(get_settings(), "learn_search_daily_cap", 1_000)
    monkeypatch.setattr(get_settings(), "learn_search_queries_per_group", 2)
    return []


def _answer(asked: list[dict[str, str]]) -> respx.Route:
    def reply(request: httpx.Request) -> httpx.Response:
        asked.append(dict(request.url.params))
        return httpx.Response(200, json={"news_results": []})

    return respx.get(websearch.API).mock(side_effect=reply)


def _query(params: dict[str, str]) -> str:
    """The query without its freshness operator."""
    query, _, window = params["q"].rpartition(" when:")
    assert window in {"12h", "2d"}
    return query


def test_parse_real_google_news_results() -> None:
    data = json.loads((FIXTURES / "serpapi_news.json").read_text())
    posts = websearch.parse_results(data, (), limit=10)
    assert len(posts) == 6
    first = posts[0]
    assert first.url.startswith("https://siliconangle.com/2026/12/18/foundation-friday")
    assert first.title == "Foundation Friday: Google, OpenAI and Meta release new AI models"
    assert first.source_name == "SiliconANGLE"
    assert first.source_key == "web:siliconangle.com"
    assert first.source_kind == "web"
    assert first.hint_groups == ()
    assert first.published_at == datetime(2026, 12, 19, 0, 17, tzinfo=UTC)
    assert posts[1].source_name == "OpenAI"
    assert posts[1].url == "https://openai.com/index/introducing-gpt-live-1-2/"

    few = websearch.parse_results(data, ("nursing",), limit=2)
    assert len(few) == 2
    assert few[0].hint_groups == ("nursing",)


def test_parse_skips_press_wires_and_bad_rows_and_opens_story_clusters() -> None:
    data = {
        "news_results": [
            {
                "title": "Acme launches an AI suite",
                "link": "https://www.prnewswire.com/news-releases/acme-ai.html",
                "iso_date": "2026-12-18T10:00:00Z",
                "source": {"name": "PR Newswire"},
            },
            {
                "highlight": {
                    "title": "Big lab ships a model",
                    "link": "https://lab.dev/model",
                    "date": "12/18/2026, 08:10 PM, +0000 UTC",
                    "source": {"name": "Lab"},
                },
                "stories": [
                    {"title": "Model coverage", "link": "https://news.dev/model", "source": {}},
                ],
            },
            {"title": "", "link": "https://empty.dev/a"},
            {"title": "Not a web page", "link": "ftp://files.dev/a"},
            "junk",
        ]
    }
    posts = websearch.parse_results(data, (), limit=10)
    assert [p.url for p in posts] == ["https://lab.dev/model", "https://news.dev/model"]
    assert posts[0].published_at == datetime(2026, 12, 18, 20, 10, tzinfo=UTC)
    assert posts[1].published_at is None
    assert posts[1].source_name == "news.dev"  # no name given: the site


def test_parse_errors() -> None:
    nothing = {"error": "Google News hasn't returned any results for this query."}
    assert websearch.parse_results(nothing, (), limit=10) == []
    with pytest.raises(LearnSourceError, match="Invalid API key"):
        websearch.parse_results({"error": "Invalid API key."}, (), limit=10)
    with pytest.raises(LearnSourceError):
        websearch.parse_results([], (), limit=10)


async def test_off_without_a_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "serpapi_key", "")
    assert not websearch.enabled()
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get(websearch.API)
        assert await websearch.WebSearchSource().fetch(NOW) == []
        assert not route.called


@respx.mock
async def test_hourly_light_core_and_daily_deep_and_profession_queries(
    searching: list[dict[str, str]],
) -> None:
    _answer(searching)
    source = websearch.WebSearchSource()
    per_day = len(websearch.CORE_LIGHT) + len(websearch.CORE_DEEP) + 2 * len(GROUPS)

    await source.fetch(NOW)  # the day's first run: everything
    assert len(searching) == per_day
    assert {p["engine"] for p in searching} == {"google_news"}
    assert {p["api_key"] for p in searching} == {"test-key"}
    assert {_query(p) for p in searching} <= ALLOWED  # never anything but the fixed lists
    light = [p["q"] for p in searching if _query(p) in websearch.CORE_LIGHT]
    assert all(q.endswith(" when:12h") for q in light)  # the last 12 hours

    searching.clear()
    await source.fetch(NOW + timedelta(hours=1))  # later the same day: the light ones only
    assert sorted(_query(p) for p in searching) == sorted(websearch.CORE_LIGHT)

    searching.clear()
    await source.fetch(NOW + timedelta(days=1))  # the next day: everything again
    assert len(searching) == per_day


@respx.mock
async def test_profession_searches_run_only_for_fields_people_follow(
    searching: list[dict[str, str]],
) -> None:
    _answer(searching)
    await websearch.WebSearchSource(frozenset({"nursing"})).fetch(NOW)
    core = {*websearch.CORE_LIGHT, *websearch.CORE_DEEP}
    # The searches for any job run for everyone.
    theirs = [group for group in GROUPS if group.key in {"nursing", "everyday_work"}]
    expected = {query for group in theirs for query in group.searches[:2]}
    assert {_query(p) for p in searching} - core == expected


@respx.mock
async def test_the_daily_cap_stops_searching(
    searching: list[dict[str, str]], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "learn_search_daily_cap", 5)
    _answer(searching)
    await websearch.WebSearchSource().fetch(NOW)
    assert len(searching) == 5
    # The cap is spent in order of priority: the light core queries come first.
    assert {_query(p) for p in searching} >= set(websearch.CORE_LIGHT)


@respx.mock
async def test_a_failed_search_never_stops_the_others(searching: list[dict[str, str]]) -> None:
    data = json.loads((FIXTURES / "serpapi_news.json").read_text())

    def reply(request: httpx.Request) -> httpx.Response:
        searching.append(dict(request.url.params))
        if _query(dict(request.url.params)) == websearch.CORE_LIGHT[0]:
            return httpx.Response(429)
        return httpx.Response(200, json=data)

    respx.get(websearch.API).mock(side_effect=reply)
    posts = await websearch.WebSearchSource().fetch(NOW)
    assert posts
    core = [p for p in posts if not p.hint_groups]
    assert len(core) == (len(websearch.CORE_LIGHT) - 1 + len(websearch.CORE_DEEP)) * 6
    nursing = [p for p in posts if p.hint_groups == ("nursing",)]
    assert len(nursing) == 2 * websearch.GROUP_RESULTS


@respx.mock
async def test_daily_searches_the_cap_left_out_run_later_and_only_searches_run_count(
    searching: list[dict[str, str]], monkeypatch: pytest.MonkeyPatch
) -> None:
    _answer(searching)
    source = websearch.WebSearchSource()
    per_day = len(websearch.CORE_LIGHT) + len(websearch.CORE_DEEP) + 2 * len(GROUPS)

    monkeypatch.setattr(get_settings(), "learn_search_daily_cap", 5)
    await source.fetch(NOW)  # 3 light and 2 deep fit
    first = [_query(p) for p in searching]
    assert len(first) == 5

    # Only the 5 that ran were counted: 3 more fit under a cap of 8.
    searching.clear()
    monkeypatch.setattr(get_settings(), "learn_search_daily_cap", 8)
    await source.fetch(NOW + timedelta(hours=1))
    assert sorted(_query(p) for p in searching) == sorted(websearch.CORE_LIGHT)

    # With room again, the daily searches the cap left out run; the ones that ran don't repeat.
    searching.clear()
    monkeypatch.setattr(get_settings(), "learn_search_daily_cap", 1_000)
    await source.fetch(NOW + timedelta(hours=2))
    later = [_query(p) for p in searching]
    assert len(later) == len(websearch.CORE_LIGHT) + per_day - len(first)
    assert set(websearch.CORE_LIGHT) <= set(later)
    assert not {q for q in first if q in websearch.CORE_DEEP} & set(later)


@respx.mock
async def test_a_run_that_fails_before_searching_leaves_the_daily_searches_due(
    searching: list[dict[str, str]], monkeypatch: pytest.MonkeyPatch
) -> None:
    _answer(searching)
    source = websearch.WebSearchSource()
    per_day = len(websearch.CORE_LIGHT) + len(websearch.CORE_DEEP) + 2 * len(GROUPS)

    def redis_down(*args: object, **kwargs: object) -> None:
        raise ConnectionError("redis went away")

    with monkeypatch.context() as patch:
        patch.setattr(Redis, "incrby", redis_down)
        with pytest.raises(ConnectionError):
            await source.fetch(NOW)
    assert searching == []

    await source.fetch(NOW + timedelta(hours=1))  # the day's searches are still due
    assert len(searching) == per_day


@respx.mock
async def test_a_daily_search_that_failed_for_now_runs_again_but_a_refused_one_waits(
    searching: list[dict[str, str]],
) -> None:
    flaky, refused = websearch.CORE_DEEP[0], websearch.CORE_DEEP[1]

    def reply(request: httpx.Request) -> httpx.Response:
        params = dict(request.url.params)
        searching.append(params)
        if _query(params) == flaky:
            return httpx.Response(503)
        if _query(params) == refused:
            return httpx.Response(200, json={"error": "Unsupported search."})
        return httpx.Response(200, json={"news_results": []})

    respx.get(websearch.API).mock(side_effect=reply)
    source = websearch.WebSearchSource()
    await source.fetch(NOW)
    searching.clear()
    await source.fetch(NOW + timedelta(hours=1))
    assert {_query(p) for p in searching} == {*websearch.CORE_LIGHT, flaky}


def test_a_long_site_name_never_shares_a_source_key() -> None:
    long = "a-very-long-subdomain-for-news.example-publisher"
    rows = [
        {"title": "One", "link": f"https://{long}.com/a"},
        {"title": "Two", "link": f"https://{long}.org/b"},
    ]
    one, two = websearch.parse_results({"news_results": rows}, (), limit=10)
    assert one.source_key != two.source_key
    assert len(one.source_key) <= 48
    assert one.source_key.startswith("web:a-very-long")
