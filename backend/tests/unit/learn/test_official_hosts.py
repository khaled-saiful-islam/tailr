"""A post from a vendor's own site is official, whichever source found it."""

from __future__ import annotations

from datetime import UTC, datetime

import pytest

from app.modules.learn.collect import new_post
from app.modules.learn.sources.base import RawPost
from app.modules.learn.sources.catalog import is_official_url

NOW = datetime(2026, 12, 19, 6, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    "url",
    [
        "https://blog.google/technology/ai/gemini-helium/",
        "https://openai.com/index/introducing-gpt-6-3-astra/",
        "https://www.anthropic.com/news/claude-conjectures",
        "https://deepmind.google/discover/blog/gemini-live/",
        "https://mistral.ai/news/mistral-5/",
    ],
)
def test_vendor_sites_are_official(url: str) -> None:
    assert is_official_url(url)


@pytest.mark.parametrize(
    "url",
    [
        "https://sdtimes.com/ai/openai-unveils-gpt-6-3-astra/",
        "https://techcrunch.com/2026/12/18/openai-adds-live-video/",
        "https://github.com/someone/some-repo",
        "not a url",
    ],
)
def test_other_sites_are_not(url: str) -> None:
    assert not is_official_url(url)


def test_a_web_search_hit_on_a_vendor_site_becomes_an_official_post() -> None:
    raw = RawPost(
        url="https://blog.google/technology/ai/gemini-helium/",
        title="Gemini Helium",
        source_key="web:blog.google",
        source_name="blog.google",
        source_kind="web",
    )
    assert new_post(raw, raw.url, NOW).official is True


def test_a_news_site_stays_unofficial() -> None:
    raw = RawPost(
        url="https://sdtimes.com/ai/openai-unveils-gpt-6-3-astra/",
        title="OpenAI unveils GPT-6.3 Astra",
        source_key="web:sdtimes.com",
        source_name="SD Times",
        source_kind="web",
    )
    assert new_post(raw, raw.url, NOW).official is False
