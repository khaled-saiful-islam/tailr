"""Reading a newsletter issue's stories (TLDR's markup)."""

from __future__ import annotations

from pathlib import Path

from app.modules.learn.sources.issues import Story, parse_issue

FIXTURES = Path(__file__).parents[2] / "fixtures" / "learn"


def test_each_story_is_its_link_title_and_blurb_and_sponsors_are_left_out() -> None:
    stories = parse_issue((FIXTURES / "tldr_ai_issue.html").read_text())
    assert [(s.url, s.title) for s in stories] == [
        ("https://mistral.ai/news/mistral-5/", "Mistral 5. Nano and Flash"),
        ("https://thinkingmachines.ai/news/inkling-interaction/", "Inkling Interaction"),
        ("https://github.com/smolswarm/smolswarm", "SmolSwarm"),
    ]
    assert stories[1].summary == (
        "Thinking Machines' Inkling Interaction is a real-time model that follows what a user "
        "is seeing, saying, and doing."
    )


def test_only_tracking_is_taken_off_a_story_link() -> None:
    html = """<article><a href="https://a.dev/p?id=7&utm_source=tldrai&utm_medium=email#top">
      <h3>A story (3 minute read)</h3></a><div class="newsletter-html">Blurb.</div></article>"""
    assert parse_issue(html) == [Story("https://a.dev/p?id=7#top", "A story", "Blurb.")]


def test_articles_without_a_link_or_title_are_skipped() -> None:
    html = """<article><h3>No link</h3></article>
      <article><a href="https://a.dev/x"></a></article>
      <article><a href="/relative"><h3>Not a story page</h3></a></article>"""
    assert parse_issue(html) == []
