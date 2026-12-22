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
from app.modules.learn.sources import feeds as feeds_module
from app.modules.learn.sources import hackernews, http, registry
from app.modules.learn.sources.arxiv import ArxivSource, to_posts
from app.modules.learn.sources.base import LearnSourceError
from app.modules.learn.sources.catalog import FEEDS, Feed
from app.modules.learn.sources.feeds import FeedSource, parse_date, parse_feed
from app.modules.learn.sources.github import (
    GitHubReleasesSource,
    is_patch_release,
    parse_releases,
)
from app.modules.learn.sources.hackernews import API as HN_API
from app.modules.learn.sources.hackernews import HackerNewsSource, parse_hits
from app.modules.learn.sources.huggingface import (
    HuggingFacePapersSource,
    HuggingFaceSource,
    parse_models,
    parse_papers,
)
from app.modules.learn.text import mentions_ai
from tests.fakes import FakeLog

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
    assert posts[0].extra_sources == ()


def test_youtube_feeds_carry_the_video_description() -> None:
    [first, second] = parse_feed((FIXTURES / "youtube.xml").read_bytes())
    assert first.title == "Astra-6.3, Model 7, and Hyper-Acceleration"
    assert first.url.startswith("https://www.youtube.com/watch?v=")
    assert first.summary.startswith("Anthropic\u2019s internal Model 7")
    assert len(first.summary) > 1_200
    assert second.summary


async def test_an_aggregator_feed_links_the_story_itself() -> None:
    """Techmeme's items point at its own page: the post is the original story instead."""
    feed = Feed(
        "techmeme", "Techmeme", "https://www.techmeme.com/feed.xml", (), False, True, via=True
    )
    with respx.mock() as mock:
        mock.get(feed.url).respond(200, content=(FIXTURES / "techmeme.xml").read_bytes())
        posts = await FeedSource(feed).fetch(NOW)
    assert [p.url for p in posts] == [
        "https://www.nytimes.com/2026/12/18/business/air-traffic-controllers-artificial-"
        "intelligence.html?unlocked_article_code=1.ZFE.kJH1.BmbvHsGkeM42&smid=url-share",
        "https://openai.com/index/human-oversight-of-ai-research",
    ]  # the Polymarket story isn't about AI
    faa, openai = posts
    assert faa.title.startswith("Sources: FAA officials push for AI")
    assert not faa.title.endswith("(New York Times)")
    assert faa.source_name == "New York Times"
    assert faa.source_key == "feed:techmeme"
    assert faa.extra_sources == (("Techmeme", "https://www.techmeme.com/261218/p48#a261218p48"),)
    assert openai.source_name == "OpenAI"


async def test_a_newsletter_feed_splits_each_new_issue_into_its_stories(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """TLDR AI's items are whole issues: each story in the newest issues is its own post,
    read later from its own site, with the issue listed under it. Sponsors are left out.
    An issue page that fails is logged and skipped; the others still count."""
    log = FakeLog()
    monkeypatch.setattr(feeds_module, "log", log)
    feed = next(f for f in FEEDS if f.key == "tldr_ai")
    assert feed.issues
    with respx.mock(assert_all_called=True) as mock:
        mock.get(feed.url).respond(200, content=(FIXTURES / "tldr_ai.xml").read_bytes())
        mock.get("https://tldr.tech/ai/2026-12-18").respond(
            200, content=(FIXTURES / "tldr_ai_issue.html").read_bytes()
        )
        mock.get("https://tldr.tech/ai/2026-12-17").respond(503)
        # Only the newest issues are read: the 16th's page is never asked for.
        posts = await FeedSource(feed).fetch(NOW)
    assert [(p.url, p.title, p.source_name) for p in posts] == [
        ("https://mistral.ai/news/mistral-5/", "Mistral 5. Nano and Flash", "mistral.ai"),
        (
            "https://thinkingmachines.ai/news/inkling-interaction/",
            "Inkling Interaction",
            "thinkingmachines.ai",
        ),
        ("https://github.com/smolswarm/smolswarm", "SmolSwarm", "github.com"),
    ]
    mistral = posts[0]
    assert mistral.excerpt is not None
    assert mistral.excerpt.startswith("Mistral has released previews of Mistral 5 Nano")
    assert mistral.text is None  # read from mistral.ai, not from the newsletter's blurb
    assert mistral.published_at == datetime(2026, 12, 18, tzinfo=UTC)
    assert mistral.extra_sources == (("TLDR AI", "https://tldr.tech/ai/2026-12-18"),)
    assert mistral.source_key == "feed:tldr_ai"
    assert mistral.hint_groups == feed.groups
    assert ("info", "learn_issue_failed") in [(level, event) for level, event, _ in log.lines]


async def test_a_newsletter_feed_whose_issues_show_no_stories_fails_the_run() -> None:
    feed = next(f for f in FEEDS if f.key == "tldr_ai")
    with respx.mock() as mock:
        mock.get(feed.url).respond(200, content=(FIXTURES / "tldr_ai.xml").read_bytes())
        mock.get("https://tldr.tech/ai/2026-12-18").respond(200, content=b"<main>new</main>")
        mock.get("https://tldr.tech/ai/2026-12-17").respond(200, content=b"<main>look</main>")
        with pytest.raises(LearnSourceError, match="no stories"):
            await FeedSource(feed).fetch(NOW)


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


def test_hacker_news_keeps_the_days_well_voted_ai_stories() -> None:
    data = json.loads((FIXTURES / "hn_algolia.json").read_text())
    posts = parse_hits(data, 50)
    assert [p.title for p in posts] == [
        "Gemini Helium",
        "Anthropic's Rattle Language",
        "Lies, damned lies, and AI benchmarks",
        "Muse Glimmer 1.5",  # no AI word, but voted so high it is read anyway
        "Long Live Anna's Archive",  # the same; the AI then drops it as not about AI
        "Run Gemma 4 faster on desktop with new LiteRT accelerators",
    ]
    # Left out: an Ask HN without a link, and an AI story under the points threshold.
    gemini = posts[0]
    assert gemini.url.startswith("https://blog.google/")
    assert gemini.source_key == "hn:blog.google"
    assert gemini.source_name == "blog.google"
    assert gemini.source_kind == "hn"
    assert gemini.published_at is not None
    assert gemini.extra_sources[0][0] == "Hacker News discussion"
    assert gemini.extra_sources[0][1].startswith("https://news.ycombinator.com/item?id=")
    assert len(parse_hits(data, 1_000)) == 1  # only Anna's Archive clears 1,000
    with pytest.raises(LearnSourceError):
        parse_hits(["not", "hits"], 50)


async def test_hacker_news_asks_algolia_for_the_last_day() -> None:
    data = json.loads((FIXTURES / "hn_algolia.json").read_text())
    with respx.mock() as mock:
        route = mock.get(HN_API).respond(200, json=data)
        posts = await HackerNewsSource().fetch(NOW)
    assert len(posts) == 6
    params = route.calls.last.request.url.params
    assert params["tags"] == "story"
    since = int(NOW.timestamp()) - 24 * 3600
    assert params["numericFilters"] == f"created_at_i>{since},points>=50"


async def test_a_full_page_from_algolia_is_logged(monkeypatch: pytest.MonkeyPatch) -> None:
    data = json.loads((FIXTURES / "hn_algolia.json").read_text())
    log = FakeLog()
    monkeypatch.setattr(hackernews, "log", log, raising=False)
    with respx.mock() as mock:
        mock.get(HN_API).respond(200, json=data)
        await HackerNewsSource().fetch(NOW)
        assert log.lines == []  # 8 stories, a page holds 200

        monkeypatch.setattr(hackernews, "PAGE_SIZE", len(data["hits"]))
        await HackerNewsSource().fetch(NOW)
    [(level, event, fields)] = log.lines
    assert (level, event) == ("warning", "learn_hn_page_full")
    assert fields["hits"] == len(data["hits"])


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
    with pytest.raises(LearnSourceError):
        parse_releases("o/tool", {"message": "rate limited"})

    with respx.mock() as mock:
        mock.get("https://api.github.com/repos/o/tool/releases").respond(200, json=releases)
        mock.get("https://api.github.com/repos/o/gone/releases").respond(404)
        assert len(await GitHubReleasesSource(("o/tool", "o/gone")).fetch(NOW)) == 2
        with pytest.raises(LearnSourceError):
            await GitHubReleasesSource(("o/gone",)).fetch(NOW)


def test_patch_releases_are_spotted() -> None:
    assert is_patch_release("openai-python v3.73.1")
    assert is_patch_release("claude-code v2.0.71")
    assert is_patch_release("llama.cpp b7445")
    assert is_patch_release("Patch release v4.57.3")
    assert not is_patch_release("openai-python v3.73.0")
    assert not is_patch_release("vllm v0.12.0")
    assert not is_patch_release("ollama v1.0")
    assert not is_patch_release("A new model, Muse Glimmer 1.5")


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


async def test_hugging_face_daily_papers_keep_the_most_upvoted() -> None:
    data = json.loads((FIXTURES / "hf_papers.json").read_text())
    papers = parse_papers(data, limit=3, min_upvotes=10)
    assert [p.url for p in papers] == [
        "https://arxiv.org/abs/2612.23279",
        "https://arxiv.org/abs/2612.28817",
        "https://arxiv.org/abs/2612.29160",
    ]
    top = papers[0]
    assert top.title.startswith("AASIST4")
    assert top.source_kind == "arxiv"  # papers: shown only to people who build with AI
    assert top.source_key == "hf_papers"
    assert top.official
    assert len(top.text or "") > 400
    assert top.published_at == datetime(2026, 12, 18, tzinfo=UTC)
    assert top.extra_sources == (
        ("Hugging Face Papers", "https://huggingface.co/papers/2612.23279"),
    )
    assert "340 upvotes" in (top.excerpt or "")
    assert len(parse_papers(data, limit=10, min_upvotes=10)) == 4  # the 0-vote one is left out
    with pytest.raises(LearnSourceError):
        parse_papers({"error": "x"}, limit=3, min_upvotes=10)

    with respx.mock() as mock:
        mock.get("https://huggingface.co/api/daily_papers").respond(200, json=data)
        assert len(await HuggingFacePapersSource().fetch(NOW)) == 4


def test_ai_words_include_model_families_and_practice() -> None:
    for title in (
        "Run Gemma 4 faster on desktop",
        "Qwen4 goes local",
        "DeepSeek ships a new flagship",
        "How can one help improve open models?",
        "Next-token prediction in 0.76 milliseconds",
        "Fine-tuning on one GPU",
        "Open-weight releases this week",
    ):
        assert mentions_ai(title), title
    assert not mentions_ai("Long Live Anna's Archive")


def test_registry_and_catalog(monkeypatch: pytest.MonkeyPatch) -> None:
    assert len(FEEDS) >= 80
    assert len({feed.key for feed in FEEDS}) == len(FEEDS)
    assert all(feed.url.startswith("https://") for feed in FEEDS)
    assert all(set(feed.groups) <= set(BY_KEY) for feed in FEEDS)
    by_key = {feed.key: feed for feed in FEEDS}
    assert {
        "ainews",
        "simonw",
        "hamel",
        "latent_space",
        "ahead_of_ai",
        "msr",
        "meta_ai",
        "techmeme",
        "last_week_in_ai",
        "tldr_ai",
        "ai_explained",
        "oneusefulthing",
        "daily_dev",
        "the_rundown",
    } <= set(by_key)
    assert by_key["techmeme"].via
    assert by_key["techmeme"].ai_filter
    assert by_key["msr"].official
    # daily.dev's blog is about developer tools in general: only its AI posts are kept.
    assert by_key["daily_dev"].url == "https://daily.dev/rss.xml"
    assert by_key["daily_dev"].ai_filter

    monkeypatch.setattr(get_settings(), "learn_sources_enabled", ["hn", "web", "arxiv"])
    monkeypatch.setattr(get_settings(), "serpapi_key", "")
    assert [s.key for s in registry.enabled_sources()] == ["hn", "arxiv"]
    monkeypatch.setattr(get_settings(), "serpapi_key", "test-key")
    assert [s.key for s in registry.enabled_sources()] == ["hn", "arxiv", "web"]
    monkeypatch.setattr(get_settings(), "learn_sources_enabled", ["pages", "hf"])
    keys = [s.key for s in registry.enabled_sources()]
    assert "page:anthropic_news" in keys
    assert {"hf", "hf_papers"} <= set(keys)
    registry.override([])
    assert registry.enabled_sources() == []
    registry.override(None)


def test_only_sources_for_fields_people_follow_are_asked(monkeypatch: pytest.MonkeyPatch) -> None:
    kinds = ["feeds", "pages", "hn", "github", "hf", "arxiv", "web"]
    monkeypatch.setattr(get_settings(), "learn_sources_enabled", kinds)
    monkeypatch.setattr(get_settings(), "serpapi_key", "test-key")

    def keys(*followed: str) -> set[str]:
        return {source.key for source in registry.enabled_sources(frozenset(followed))}

    nurse = keys("nursing")
    # The AI world's own news, and sources for any job, are for everyone.
    assert {"feed:openai", "feed:zdnet_ai", "page:anthropic_news", "hn", "web"} <= nurse
    assert {"feed:nursing_times", "feed:stat"} <= nurse
    assert nurse.isdisjoint({"feed:artificial_lawyer", "feed:hubspot_sales", "arxiv", "github"})

    engineer = keys("data_ai")
    assert {"arxiv", "github", "hf", "hf_papers", "feed:aws_ml"} <= engineer
    assert "feed:nursing_times" not in engineer

    # Nobody yet (a new install): only what serves everyone.
    assert "feed:openai" in keys()
    assert keys().isdisjoint({"feed:nursing_times", "arxiv"})
