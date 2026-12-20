"""Chat's web searches: a share of the day's cap that always leaves Daily Read room."""

from __future__ import annotations

from collections.abc import AsyncIterator
from datetime import UTC, datetime

import httpx
import pytest
import respx

from app.core.config import get_settings
from app.core.redis import get_redis
from app.modules.learn.chat import search as chat_search
from app.modules.learn.sources import http, websearch

NOW = datetime(2026, 12, 20, 23, 30, tzinfo=UTC)
ANSWER = {
    "organic_results": [
        {"link": "https://mistral.ai/news/nano", "title": "Mistral 5 Nano", "snippet": "Small."},
        {"link": "ftp://old.example.com/nano", "title": "Not a web page", "snippet": "x"},
        {"link": "https://huggingface.co/mistral", "title": "On Hugging Face", "snippet": "y"},
    ]
}


@pytest.fixture(autouse=True)
async def fresh_client() -> AsyncIterator[None]:
    http.set_client(None)
    yield
    http.set_client(None)


@pytest.fixture(autouse=True)
def searching(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "serpapi_key", "test-key")
    monkeypatch.setattr(get_settings(), "learn_search_daily_cap", 300)
    monkeypatch.setattr(get_settings(), "learn_chat_search_daily_cap", 100)
    monkeypatch.setattr(get_settings(), "learn_chat_search_reserve", 30)
    monkeypatch.setattr(chat_search, "planned_left", lambda now, done: 0)


async def _counters() -> tuple[int, int]:
    redis = get_redis()
    shared = await redis.get(websearch.calls_key(NOW))
    chat = await redis.get(chat_search.chat_calls_key(NOW))
    return int(shared or 0), int(chat or 0)


def _daily() -> int:
    return sum(1 for search in websearch.plan(set()) if search.daily)


def test_planned_left_at_the_start_of_the_day(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.undo()
    midnight = datetime(2026, 12, 20, 0, 0, tzinfo=UTC)
    assert chat_search.planned_left(midnight, set()) == 3 * 24 + _daily()


def test_planned_left_late_in_the_day(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.undo()
    every_daily = {search.key for search in websearch.plan(set()) if search.daily}
    assert chat_search.planned_left(NOW, every_daily) == 0
    # Before this hour's run at :07, it still counts.
    assert chat_search.planned_left(NOW.replace(minute=5), every_daily) == 3


async def test_chat_searches_while_daily_read_has_room() -> None:
    with respx.mock() as mock:
        mock.get(websearch.API).respond(json=ANSWER)
        found = await chat_search.search("Mistral 5 Nano hardware", NOW)
    assert found == [
        chat_search.Result("Mistral 5 Nano", "https://mistral.ai/news/nano", "Small."),
        chat_search.Result("On Hugging Face", "https://huggingface.co/mistral", "y"),
    ]
    assert await _counters() == (1, 1)


async def test_chat_stops_at_its_own_cap() -> None:
    await get_redis().set(chat_search.chat_calls_key(NOW), 100)
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get(websearch.API).respond(json=ANSWER)
        assert await chat_search.search("Mistral 5 Nano", NOW) is None
    assert not route.called
    assert await _counters() == (0, 100)


async def test_chat_leaves_room_for_daily_read_and_the_reserve(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(chat_search, "planned_left", lambda now, done: 100)
    await get_redis().set(websearch.calls_key(NOW), 170)  # 170 + 1 + 100 + 30 = 301
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get(websearch.API).respond(json=ANSWER)
        assert await chat_search.search("Mistral 5 Nano", NOW) is None
        assert not route.called
        assert await _counters() == (170, 0)

        await get_redis().set(websearch.calls_key(NOW), 169)  # exactly 300: allowed
        assert await chat_search.search("Mistral 5 Nano", NOW) is not None
    assert await _counters() == (170, 1)


async def test_the_same_search_twice_costs_one() -> None:
    with respx.mock() as mock:
        route = mock.get(websearch.API).respond(json=ANSWER)
        first = await chat_search.search("Mistral 5 Nano", NOW)
        again = await chat_search.search(" mistral 5 nano ", NOW)
    assert again == first
    assert route.call_count == 1
    assert await _counters() == (1, 1)


async def test_only_the_query_is_sent() -> None:
    with respx.mock() as mock:
        route = mock.get(websearch.API).respond(json=ANSWER)
        await chat_search.search("Mistral 5 Nano hardware", NOW)
    params = dict(route.calls[0].request.url.params)
    assert params["q"] == "Mistral 5 Nano hardware"
    assert params["engine"] == "google"


async def test_a_failed_search_gives_its_count_back() -> None:
    with respx.mock() as mock:
        mock.get(websearch.API).mock(return_value=httpx.Response(503))
        assert await chat_search.search("Mistral 5 Nano", NOW) is None
    assert await _counters() == (0, 0)
    with respx.mock() as mock:
        route = mock.get(websearch.API).respond(json=ANSWER)
        assert await chat_search.search("Mistral 5 Nano", NOW) is not None
    assert route.call_count == 1  # nothing was remembered from the failure


async def test_nothing_is_searched_without_a_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "serpapi_key", "")
    assert await chat_search.search("Mistral 5 Nano", NOW) is None
    assert await _counters() == (0, 0)
