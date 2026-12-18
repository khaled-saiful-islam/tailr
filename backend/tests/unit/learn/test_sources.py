"""Source plug-ins: parsing real recorded answers, and fetching through a mocked network."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from datetime import UTC, datetime
from itertools import pairwise
from pathlib import Path

import httpx
import pytest
import respx

from app.core.config import get_settings
from app.modules.learn.professions import BY_KEY
from app.modules.learn.sources import http, registry, websearch
from app.modules.learn.sources.arxiv import ArxivSource, to_posts
from app.modules.learn.sources.base import LearnSourceError
from app.modules.learn.sources.catalog import FEEDS, Feed
from app.modules.learn.sources.feeds import FeedSource, parse_date, parse_feed
from app.modules.learn.sources.github import GitHubReleasesSource, parse_releases
from app.modules.learn.sources.hackernews import HackerNewsSource, parse_story
from app.modules.learn.sources.huggingface import HuggingFaceSource, parse_models

FIXTURES = Path(__file__).parents[2] / "fixtures" / "learn"
NOW = datetime(2026, 12, 16, 9, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
async def fresh_client() -> AsyncIterator[None]:
    http.set_client(None)
    yield
    http.set_client(None)


def test_parse_dates_in_every_spelling_feeds_use() -> None:
    assert parse_date("2026-12-15T10:00:00Z") == datetime(2026, 12, 15, 10, tzinfo=UTC)
    assert parse_date("Tue, 15 Dec 2026 16:40:00 -0500") is not None
    assert parse_date("Dec 15, 2026 2:57pm") == datetime(2026, 12, 15, 14, 57, tzinfo=UTC)
    assert parse_date("2026-12-15") == datetime(2026, 12, 15, tzinfo=UTC)
    assert parse_date("not a date") is None
    assert parse_date(None) is None


def test_parse_a_real_rss_feed() -> None:
    items = parse_feed((FIXTURES / "hrdive.xml").read_bytes())
    assert len(items) == 10
    assert items[0].url.startswith("https://www.hrdive.com/news/")
    assert items[0].published_at is not None
    assert all(a.published_at >= b.published_at for a, b in pairwise(items))  # type: ignore[operator]


def test_parse_atom_and_rdf_and_odd_titles() -> None:
    atom = b"""<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
      <entry><title>Old</title><link rel="self" href="https://x.dev/self"/>
        <link href="https://x.dev/old"/><updated>2026-12-01T00:00:00Z</updated>
        <summary>&lt;p&gt;Short&lt;/p&gt;</summary></entry>
      <entry><title type="html">&lt;![CDATA[New  one]]&gt;</title>
        <link rel="alternate" href="https://x.dev/new"/>
        <published>2026-12-10T00:00:00Z</published>
        <content type="html">&lt;p&gt;Full &lt;b&gt;text&lt;/b&gt;&lt;/p&gt;</content></entry>
      <entry><title>No link</title></entry>
    </feed>"""
    items = parse_feed(atom)
    assert [i.title for i in items] == ["New one", "Old"]
    assert items[0].url == "https://x.dev/new"
    assert items[0].content == "Full text"
    assert items[1].url == "https://x.dev/old"
    assert items[1].summary == "Short"

    rdf = b"""<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
      xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
      <item><title>RDF item</title><link>https://y.dev/a</link><dc:date>2026-12-11</dc:date></item>
    </rdf:RDF>"""
    assert parse_feed(rdf)[0].url == "https://y.dev/a"

    guid = b"""<rss><channel><item><title>By guid</title>
      <guid>https://z.dev/1</guid></item></channel></rss>"""
    assert parse_feed(guid)[0].url == "https://z.dev/1"

    with pytest.raises(LearnSourceError):
        parse_feed(b"<html><body>Not a feed</body></html>")
    with pytest.raises(LearnSourceError):
        parse_feed(b"<<<")


async def test_a_feed_source_keeps_only_ai_posts_when_asked() -> None:
    body = b"""<rss><channel>
      <item><title>Nurses try an AI scribe</title><link>https://n.dev/1</link>
        <description>Ward trial</description></item>
      <item><title>Shift patterns in 2027</title><link>https://n.dev/2</link></item>
    </channel></rss>"""
    feed = Feed("n", "Nursing Daily", "https://n.dev/feed", ("nursing",), False, True)
    with respx.mock(assert_all_called=True) as mock:
        mock.get("https://n.dev/feed").respond(200, content=body)
        posts = await FeedSource(feed).fetch(NOW)
    assert [p.title for p in posts] == ["Nurses try an AI scribe"]
    assert posts[0].source_key == "feed:n"
    assert posts[0].hint_groups == ("nursing",)
    assert posts[0].excerpt == "Ward trial"


async def test_http_errors_become_source_errors() -> None:
    with respx.mock() as mock:
        mock.get("https://bad.dev/feed").respond(503)
        mock.get("https://bad.dev/json").respond(200, content=b"nope")
        mock.get("https://bad.dev/down").mock(side_effect=httpx.ConnectError("down"))
        with pytest.raises(LearnSourceError, match="503"):
            await http.get_bytes("https://bad.dev/feed")
        with pytest.raises(LearnSourceError, match="JSON"):
            await http.get_json("https://bad.dev/json")
        with pytest.raises(LearnSourceError, match="network"):
            await http.get_bytes("https://bad.dev/down")
        mock.get("https://bad.dev/big").respond(200, content=b"x" * 50)
        with pytest.raises(LearnSourceError, match="large"):
            await http.get_bytes("https://bad.dev/big", max_bytes=10)


def test_hacker_news_keeps_popular_ai_stories() -> None:
    story = {
        "id": 7,
        "type": "story",
        "url": "https://blog.dev/agents",
        "title": "Claude agents in practice",
        "score": 300,
        "time": 1765800000,
    }
    post = parse_story(story, 60)
    assert post is not None
    assert post.source_name == "blog.dev"
    assert post.extra_sources == (
        ("Hacker News discussion", "https://news.ycombinator.com/item?id=7"),
    )
    assert parse_story({**story, "score": 10}, 60) is None
    assert parse_story({**story, "title": "Rust 2.0 is out"}, 60) is None
    assert parse_story({**story, "type": "job"}, 60) is None
    assert parse_story({**story, "url": ""}, 60) is None
    assert parse_story(None, 60) is None


async def test_hacker_news_fetch() -> None:
    api = "https://hacker-news.firebaseio.com/v0"
    with respx.mock() as mock:
        mock.get(f"{api}/topstories.json").respond(200, json=[1, 2])
        mock.get(f"{api}/item/1.json").respond(
            200,
            json={
                "id": 1,
                "type": "story",
                "url": "https://a.dev",
                "title": "New LLM",
                "score": 99,
            },
        )
        mock.get(f"{api}/item/2.json").respond(500)
        posts = await HackerNewsSource().fetch(NOW)
    assert [p.title for p in posts] == ["New LLM"]


async def test_github_releases() -> None:
    releases = [
        {"html_url": "https://github.com/o/tool/releases/v2", "name": "v2.0.0", "body": "Notes"},
        {"html_url": "https://github.com/o/tool/releases/v3", "name": "v3", "prerelease": True},
        {"html_url": "https://github.com/o/tool/releases/x", "tag_name": "tool 1.9"},
    ]
    posts = parse_releases("o/tool", releases)
    assert [p.title for p in posts] == ["tool v2.0.0", "tool 1.9"]
    assert posts[0].official
    assert posts[0].text == "Notes"
    assert posts[0].links[0][0] == "https://raw.githubusercontent.com/o/tool/HEAD/README.md"
    with pytest.raises(LearnSourceError):
        parse_releases("o/tool", {"message": "rate limited"})

    with respx.mock() as mock:
        mock.get("https://api.github.com/repos/o/tool/releases").respond(200, json=releases)
        mock.get("https://api.github.com/repos/o/gone/releases").respond(404)
        assert len(await GitHubReleasesSource(("o/tool", "o/gone")).fetch(NOW)) == 2
        with pytest.raises(LearnSourceError):
            await GitHubReleasesSource(("o/gone",)).fetch(NOW)


async def test_hugging_face_and_arxiv() -> None:
    models = json.loads((FIXTURES / "hf.json").read_text())
    posts = parse_models([*models, {"id": "no-slash"}, {"id": "a/b", "private": True}])
    assert len(posts) == len(models)
    assert posts[0].text_url
    assert posts[0].text_url.endswith("/raw/main/README.md")
    with pytest.raises(LearnSourceError):
        parse_models({"error": "x"})

    papers = to_posts((FIXTURES / "arxiv.xml").read_bytes())
    assert len(papers) == 3
    assert papers[0].url.startswith("https://arxiv.org/abs/")
    assert papers[0].source_kind == "arxiv"
    assert len(papers[0].text or "") > 600

    with respx.mock() as mock:
        mock.get("https://huggingface.co/api/models").respond(200, json=models)
        mock.get("https://export.arxiv.org/api/query").respond(
            200, content=(FIXTURES / "arxiv.xml").read_bytes()
        )
        assert len(await HuggingFaceSource().fetch(NOW)) == len(models)
        assert len(await ArxivSource().fetch(NOW)) == 3


async def test_web_search_uses_only_the_catalog_and_its_caps(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    group = BY_KEY["nursing"]
    assert websearch.light_query(group) == group.searches[0]
    deep = websearch.deep_queries(group, 4)
    assert len(deep) == 4
    assert len(set(deep)) == 4
    found = websearch.parse_results(
        {
            "results": [
                {
                    "url": "https://n.dev/a",
                    "title": "AI in wards",
                    "page_age": "2026-12-15T08:00:00",
                    "description": "x",
                },
                {"url": "ftp://n.dev/b", "title": "Skip"},
                "junk",
            ]
        },
        group,
        NOW,
    )
    assert [p.url for p in found] == ["https://n.dev/a"]
    assert found[0].hint_groups == ("nursing",)
    assert found[0].published_at is not None
    assert websearch.parse_results({"web": {"results": []}}, group, NOW) == []
    with pytest.raises(LearnSourceError):
        websearch.parse_results([], group, NOW)

    source = websearch.WebSearchSource()
    monkeypatch.setattr(get_settings(), "web_search_api_key", "")
    assert not websearch.enabled()
    assert await source.fetch(NOW) == []

    monkeypatch.setattr(get_settings(), "web_search_api_key", "test-key")
    monkeypatch.setattr(get_settings(), "learn_deep_queries_per_group", 2)
    monkeypatch.setattr(get_settings(), "learn_search_daily_cap", 50)
    asked: list[str] = []

    def answer(request: httpx.Request) -> httpx.Response:
        assert request.headers["X-Subscription-Token"] == "test-key"
        asked.append(request.url.params["q"])
        return httpx.Response(200, json={"results": []})

    with respx.mock() as mock:
        mock.get(get_settings().web_search_url).mock(side_effect=answer)
        await source.fetch(NOW)
        assert len(asked) == 50  # stopped at the daily cap
        searches = {q for g in BY_KEY.values() for q in websearch.deep_queries(g, 12)}
        assert set(asked) <= searches  # never anything but the fixed catalog


def test_registry_and_catalog(monkeypatch: pytest.MonkeyPatch) -> None:
    assert len(FEEDS) >= 60
    assert len({feed.key for feed in FEEDS}) == len(FEEDS)
    assert all(feed.url.startswith("https://") for feed in FEEDS)
    assert all(set(feed.groups) <= set(BY_KEY) for feed in FEEDS)
    monkeypatch.setattr(get_settings(), "learn_sources_enabled", ["hn", "web", "arxiv"])
    monkeypatch.setattr(get_settings(), "web_search_api_key", "")
    assert [s.key for s in registry.enabled_sources()] == ["hn", "arxiv"]
    registry.override([])
    assert registry.enabled_sources() == []
    registry.override(None)
