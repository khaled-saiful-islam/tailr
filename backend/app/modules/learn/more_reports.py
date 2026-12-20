"""More reports of a short post's story, found by one web search, for its explainer.

An explainer only says what its sources say, so a short post (a repo, a paper's abstract, a
changelog) can't fill three minutes on its own. When the post and its other reports are
short (`explainer_fit.THIN_WORDS`), the post's title is searched on the web; the pages found
are read like any other report and cited as sources.

* The search sends the post's title and nothing about the reader.
* Only pages in a Latin script are used: the reader reads English or Malay, and the check
  can't hold a translated claim to its source.
* One search per post, counted against the day's search cap; what it found is remembered
  for a week, so other readers' explainers of the post (another field, depth or language)
  reuse it. A search that fails isn't remembered, so a later explainer tries again.
"""

from __future__ import annotations

import json
from datetime import timedelta

from app.core.clock import utcnow
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.modules.learn.models import LearnPost
from app.modules.learn.sources import websearch
from app.modules.learn.text import canonical_url, hostname, without_tracking

log = get_logger(__name__)

RESULTS = 10
REMEMBER_SECONDS = int(timedelta(days=7).total_seconds())
MAX_QUERY_CHARS = 200
# Latin letters run up to the end of Latin Extended-B; a readable page is mostly them.
LATIN_END = 0x24F
MIN_LATIN_SHARE = 0.8
# Pages that aren't reports: discussion threads, videos and social posts.
NOT_REPORTS = frozenset(
    {
        "news.ycombinator.com",
        "reddit.com",
        "youtube.com",
        "x.com",
        "twitter.com",
        "linkedin.com",
        "facebook.com",
        "instagram.com",
        "tiktok.com",
    }
)


def readable(text: str) -> bool:
    """Mostly Latin letters: a page the reader (and the check) can read."""
    letters = [char for char in text if char.isalpha()]
    if not letters:
        return False
    latin = sum(1 for char in letters if ord(char) <= LATIN_END)
    return latin / len(letters) >= MIN_LATIN_SHARE


def _key(post: LearnPost) -> str:
    return f"learn:more_reports:{post.id}"


def _is_report(host: str) -> bool:
    bare = host.removeprefix("www.").removeprefix("m.")
    return bool(bare) and bare not in NOT_REPORTS


def pick(data: object, post: LearnPost) -> list[dict[str, str]]:
    """Web pages about the story, in Google's order: not the post, not a page twice, and
    not a discussion, video or social post."""
    rows = data.get("organic_results") if isinstance(data, dict) else None
    seen = {canonical_url(post.url)}
    found = []
    for row in rows if isinstance(rows, list) else []:
        link = row.get("link") if isinstance(row, dict) else None
        if not isinstance(link, str) or not link.startswith(("https://", "http://")):
            continue
        url = without_tracking(link)
        host = hostname(url)
        if canonical_url(url) in seen or not _is_report(host):
            continue
        seen.add(canonical_url(url))
        name = row.get("source")
        found.append({"name": name if isinstance(name, str) and name else host, "url": url})
    return found


async def links(post: LearnPost) -> list[dict[str, str]]:
    """Other pages about the post's story, best first; none when search is off or spent."""
    if not websearch.enabled():
        return []
    remembered = await get_redis().get(_key(post))
    if remembered is not None:
        return list(json.loads(remembered))
    if not await websearch.spend_one(utcnow()):
        log.info("learn_more_reports_capped", post=str(post.id))
        return []
    try:
        data = await websearch.search_web(post.title[:MAX_QUERY_CHARS], RESULTS)
    except Exception:  # more reports are optional: the explainer is written either way
        log.exception("learn_more_reports_failed", post=str(post.id))
        return []
    found = pick(data, post)
    await get_redis().set(_key(post), json.dumps(found), ex=REMEMBER_SECONDS)
    return found
