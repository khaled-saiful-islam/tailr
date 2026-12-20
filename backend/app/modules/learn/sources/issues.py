"""Newsletter issues: a feed whose items are whole issues (TLDR AI), not stories.

Read as one article, an issue page is a sponsor's blurb and a list of headlines: too little
to learn from, so it was dropped. Instead each story in it is its own post, read later from
the story's own site, with the issue listed under it ("also covered by"). Sponsors are left
out.

The markup read is TLDR's (checked 2026-12-20): each story is an `<article>` holding a link
to the story around an `<h3>` title ("Mistral 5. Nano and Flash (8 minute read)") and a
short blurb in `.newsletter-html`.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from selectolax.lexbor import LexborHTMLParser

from app.modules.learn.text import without_tracking

ISSUES = 2  # the newest issues; TLDR sends one each weekday and Learn checks every hour
_LABEL = re.compile(r"\s*\((?:\d+\s+minute\s+read|github\s+repo|website|video|podcast)\)\s*$", re.I)
_SPONSOR = re.compile(r"\(sponsor\)\s*$", re.I)


@dataclass(frozen=True)
class Story:
    url: str
    title: str
    summary: str


def _words(text: str) -> str:
    return " ".join(text.split())


def parse_issue(html: str) -> list[Story]:
    """The issue's stories in order, without sponsors or links that don't lead to a page."""
    stories = []
    for article in LexborHTMLParser(html).css("article"):
        link, heading = article.css_first("a[href]"), article.css_first("h3")
        if link is None or heading is None:
            continue
        url = (link.attributes.get("href") or "").strip()
        title = _words(heading.text())
        if not title or not url.startswith("https://") or _SPONSOR.search(title):
            continue
        blurb = article.css_first(".newsletter-html")
        summary = _words(blurb.text(separator=" ")) if blurb else ""
        stories.append(Story(without_tracking(url), _LABEL.sub("", title), summary))
    return stories
