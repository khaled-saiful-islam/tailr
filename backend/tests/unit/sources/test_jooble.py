"""Jooble: the official job search API. Short ads only, and 100 free searches a day."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from datetime import UTC, datetime
from pathlib import Path

import httpx
import pytest
import respx

from app.core.config import get_settings
from app.modules.sources import http, jooble, registry
from app.modules.sources.base import SearchQuery, SourceError

FIXTURE = Path(__file__).parents[2] / "fixtures" / "sources" / "jooble_search.json"
KEY = "test-key-123"
NOW = datetime(2026, 12, 22, 13, 0, tzinfo=UTC)
QUERY = SearchQuery(keywords="software engineer", location="Kuala Lumpur", freshness_days=7)


def _recorded() -> dict[str, object]:
    data: dict[str, object] = json.loads(FIXTURE.read_text())
    return data


@pytest.fixture(autouse=True)
async def set_up(monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[None]:
    monkeypatch.setattr(get_settings(), "jooble_api_key", KEY)
    monkeypatch.setattr(get_settings(), "jooble_daily_cap", 90)
    monkeypatch.setattr(get_settings(), "sources_enabled", ["linkedin", "jooble"])
    monkeypatch.setattr(jooble, "utcnow", lambda: NOW)
    http.set_client(None)
    yield
    http.set_client(None)


def test_parse_a_real_answer() -> None:
    cards = jooble.parse_search(_recorded())
    assert len(cards) == 5  # the one without a company is left out
    first = cards[1]
    assert (first.title, first.company) == ("Software Engineer", "DHL Group")
    assert first.location == "Cyberjaya, Selangor"
    assert first.source == "jooble"
    assert first.external_id == "4745635649131717630"
    assert first.url.startswith("https://my.jooble.org/desc/4745635649131717630")
    assert first.posted_at == datetime(2026, 12, 17, tzinfo=UTC)
    assert all(card.short_ad for card in cards)
    for card in cards:
        assert card.snippet
        assert not any(mark in card.snippet for mark in ("<b>", "&nbsp;", "\n", "..."))
    paid = next(card for card in cards if card.company.startswith("OCEAN"))
    assert (paid.salary_min, paid.salary_max) == (2000, 3000)
    assert "internship" in {card.employment_type for card in cards}


@pytest.mark.parametrize(
    ("raw", "shown"),
    [
        (
            "&nbsp;...,  operations, and <b>IT</b> groups...&nbsp;",
            "\u2026operations, and IT groups\u2026",
        ),
        ("-Maintain the <b>ledger </b>daily", "-Maintain the ledger daily\u2026"),
        ("...&nbsp;", None),
        (None, None),
    ],
)
def test_a_cut_ad_says_where_it_was_cut(raw: str | None, shown: str | None) -> None:
    row = {"id": 1, "title": "A", "company": "B", "link": "https://my.jooble.org/desc/1"}
    [card] = jooble.parse_search({"jobs": [{**row, "snippet": raw}]})
    assert card.snippet == shown


def test_parse_skips_rows_it_cannot_use() -> None:
    assert jooble.parse_search({}) == []
    assert jooble.parse_search({"jobs": [None, {"id": 1}, {"title": "x", "company": "y"}]}) == []
    unsafe = {"id": 1, "title": "A", "company": "B", "link": "javascript:alert(1)"}
    assert jooble.parse_search({"jobs": [unsafe]}) == []


@respx.mock
async def test_search_asks_the_malaysian_address_and_keeps_recent_jobs() -> None:
    route = respx.post(f"https://my.jooble.org/api/{KEY}").respond(json=_recorded())
    cards = await jooble.JoobleSource().search(QUERY)
    sent = json.loads(route.calls[0].request.content)
    assert sent["keywords"] == "software engineer"
    assert sent["location"] == "Kuala Lumpur"
    assert cards
    assert all(card.posted_at and (NOW - card.posted_at).days < 7 for card in cards)


@respx.mock
async def test_the_day_s_searches_stop_at_the_cap(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "jooble_daily_cap", 1)
    route = respx.post(f"https://my.jooble.org/api/{KEY}").respond(json={"jobs": []})
    source = jooble.JoobleSource()
    await source.search(QUERY)
    with pytest.raises(SourceError, match="used up"):
        await source.search(QUERY)
    assert route.call_count == 1


@respx.mock
async def test_errors_never_show_the_key() -> None:
    respx.post(f"https://my.jooble.org/api/{KEY}").mock(side_effect=httpx.ConnectError("no"))
    with pytest.raises(SourceError) as failure:
        await jooble.JoobleSource().search(QUERY)
    assert KEY not in str(failure.value)
    respx.post(f"https://my.jooble.org/api/{KEY}").respond(200, text="<html>busy</html>")
    with pytest.raises(SourceError, match="not JSON"):
        await jooble.JoobleSource().search(QUERY)


def test_off_without_a_key(monkeypatch: pytest.MonkeyPatch) -> None:
    assert registry.enabled_keys() == ["linkedin", "jooble"]
    monkeypatch.setattr(get_settings(), "jooble_api_key", "")
    assert registry.enabled_keys() == ["linkedin"]
    note = next(info.note for info in registry.catalog() if info.key == "jooble")
    assert note == "Not set up yet."
