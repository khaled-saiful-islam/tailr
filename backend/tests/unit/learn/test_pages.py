"""Pages without a feed: real index pages, recorded, read for their newest dated articles."""

from __future__ import annotations

from collections.abc import AsyncIterator
from datetime import UTC, datetime
from pathlib import Path

import pytest
import respx

from app.core.config import get_settings
from app.modules.learn.sources import http
from app.modules.learn.sources.base import LearnSourceError
from app.modules.learn.sources.pages import PAGES, Page, PageSource, parse_index

FIXTURES = Path(__file__).parents[2] / "fixtures" / "learn"
NOW = datetime(2026, 12, 19, 6, 0, tzinfo=UTC)
BY_KEY = {page.key: page for page in PAGES}


@pytest.fixture(autouse=True)
async def fresh_client() -> AsyncIterator[None]:
    http.set_client(None)
    yield
    http.set_client(None)


def _read(name: str, key: str) -> list[tuple[str, str, datetime]]:
    page = BY_KEY[key]
    items = parse_index((FIXTURES / name).read_text(), page.url, page.pattern)
    return [(item.url, item.title, item.published_at) for item in items]


def test_anthropic_news_rows_and_featured_cards() -> None:
    items = _read("anthropic_news.html", "anthropic_news")
    assert items == [
        (
            "https://www.anthropic.com/news/expanding-safeguards-ai-research",
            "Expanding our safeguards on AI research",
            datetime(2026, 12, 18, tzinfo=UTC),
        ),
        (
            "https://www.anthropic.com/news/model-hardware-standard-arm",
            "Advancing the Model Hardware Standard with Arm",
            datetime(2026, 12, 16, tzinfo=UTC),
        ),
        (
            "https://www.anthropic.com/news/disrupting-deceptive-recruitment-russia",
            "Disrupting the use of Claude in a deceptive recruitment operation for Russia\u2019s "
            "war in Ukraine",
            datetime(2026, 12, 15, tzinfo=UTC),
        ),
        (
            "https://www.anthropic.com/research/measuring-capabilities-pacing-frontier",
            "Measuring model capabilities for pacing the frontier",
            datetime(2026, 12, 4, tzinfo=UTC),
        ),
    ]


def test_anthropic_engineering_cards_skip_image_only_links() -> None:
    items = _read("anthropic_engineering.html", "anthropic_engineering")
    assert [
        (url.rsplit("/", 1)[1], title, when.date().isoformat()) for url, title, when in items
    ] == [
        ("migrating-api-to-rust", "Migrating our Messages API to Rust", "2026-11-25"),
        ("building-strong-safety-evaluations", "Building strong safety evaluations", "2026-11-13"),
        ("components-of-agent-memory", "The components of agent memory", "2026-11-06"),
    ]


def test_the_batch_issues_use_the_link_label_and_skip_undated_and_other_articles() -> None:
    items = _read("the_batch.html", "the_batch")
    assert [(url, title) for url, title, _ in items] == [
        (
            "https://www.deeplearning.ai/the-batch/issue-384",
            "OpenAI Bounces Back, Qwen4 Goes Local, Gemini's Live Model, RSI In Action",
        ),
        (
            "https://www.deeplearning.ai/the-batch/issue-383",
            "Amazon\u2019s Open Model, A Cryptic Warning, Meta\u2019s Latest AI Gadget, "
            "Research on Agentic Memory",
        ),
    ]
    assert [when.day for _, _, when in items] == [18, 11]


def test_the_summary_ai_issues_from_its_cards_not_its_author_links() -> None:
    assert _read("the_summary_ai.html", "the_summary_ai") == [
        (
            "https://thesummary.ai/p/new-post-4f446890e4aa0753",
            "🚀 OpenAI Launches GPT-6.3 Astra",
            datetime(2026, 12, 18, 10, 50, tzinfo=UTC),
        ),
        (
            "https://thesummary.ai/p/openai-launches-gpt-6-2",
            "🚀 OpenAI Launches GPT-6.2",
            datetime(2026, 11, 17, 9, 12, tzinfo=UTC),
        ),
    ]


def test_microsoft_ai_reads_time_elements() -> None:
    items = _read("microsoft_ai.html", "microsoft_ai")
    assert len(items) == 2
    url, title, when = items[0]
    assert url.startswith("https://microsoft.ai/news/")
    assert title
    assert when.year == 2026
    assert when.tzinfo is not None


def test_undated_and_unmatched_links_are_skipped() -> None:
    html = """<main>
      <article><h2><a href="/blog/old-post">An undated post</a></h2></article>
      <article><h2><a href="/elsewhere/x">Not an article link</a></h2><p>Dec 1, 2026</p></article>
      <article><h2><a href="/blog/new-post">A dated post</a></h2><p>December 2, 2026</p></article>
      <div><h3><a href="/blog/a">Two in one box</a></h3><h3><a href="/blog/b">B</a></h3>
        <span>Dec 3, 2026</span></div>
    </main>"""
    items = parse_index(html, "https://site.dev/blog", r"^/blog/[a-z-]+$")
    assert [(i.url, i.published_at.day) for i in items] == [("https://site.dev/blog/new-post", 2)]


async def test_a_page_source_fetches_and_fails_loudly_when_nothing_is_found() -> None:
    page = Page("demo", "Demo", "https://site.dev/blog", r"^/blog/[a-z-]+$", official=True)
    html = '<article><h2><a href="/blog/a-post">A post</a></h2><time>Dec 18, 2026</time></article>'
    with respx.mock() as mock:
        mock.get("https://site.dev/blog").respond(200, html=html)
        [post] = await PageSource(page).fetch(NOW)
        assert post.url == "https://site.dev/blog/a-post"
        assert post.source_key == "page:demo"
        assert post.source_name == "Demo"
        assert post.official

        mock.get("https://site.dev/blog").respond(200, html="<main>Redesigned</main>")
        with pytest.raises(LearnSourceError, match="no dated articles"):
            await PageSource(page).fetch(NOW)


async def test_an_index_page_is_read_only_up_to_the_article_size_limit(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    page = Page("demo", "Demo", "https://site.dev/blog", r"^/blog/[a-z-]+$")
    html = '<article><h2><a href="/blog/a-post">A post</a></h2><time>Dec 18, 2026</time></article>'
    assert get_settings().learn_fetch_max_bytes <= 1_500_000
    monkeypatch.setattr(get_settings(), "learn_fetch_max_bytes", len(html) - 1)
    with respx.mock() as mock:
        mock.get("https://site.dev/blog").respond(200, html=html)
        with pytest.raises(LearnSourceError, match="too large"):
            await PageSource(page).fetch(NOW)


def test_the_page_catalog() -> None:
    assert {
        "anthropic_news",
        "anthropic_engineering",
        "the_batch",
        "microsoft_ai",
        "the_summary_ai",
    } <= set(BY_KEY)
    assert all(page.url.startswith("https://") for page in PAGES)
    assert BY_KEY["anthropic_news"].official
    assert not BY_KEY["the_batch"].official
    assert not BY_KEY["the_summary_ai"].official
