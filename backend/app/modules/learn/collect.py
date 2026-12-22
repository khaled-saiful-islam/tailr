"""Collect, every hour: ask every source what's new and keep one post per story.

Shared and person-free. A story told by several sites becomes one post: the official source
(vendor blog, changelog, release, paper) is the post's link, the others are listed under it.
Posts older than 7 days at collection are skipped (the quality bar).
"""

from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field, replace
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import utcnow
from app.core.db import session_scope
from app.core.logging import get_logger
from app.modules.learn.models import LearnPost
from app.modules.learn.repository import LearnRepository
from app.modules.learn.sources import registry
from app.modules.learn.sources.base import LearnSource, RawPost, SourceResult
from app.modules.learn.sources.catalog import is_official_url
from app.modules.learn.text import canonical_url, fingerprint, same_story
from app.modules.sources.models import SourceRun

log = get_logger(__name__)

MAX_AGE = timedelta(days=7)
STORY_WINDOW = timedelta(days=3)
SOURCE_CONCURRENCY = 6
MAX_OTHER_SOURCES = 6


@dataclass
class CollectStats:
    sources: int = 0
    failed: int = 0
    found: int = 0
    new: int = 0
    merged: int = 0
    skipped_old: int = 0
    skipped_links: int = 0
    errors: dict[str, str] = field(default_factory=dict)


async def _run(source: LearnSource, now: datetime, gate: asyncio.Semaphore) -> SourceResult:
    async with gate:
        started = time.perf_counter()
        result = SourceResult(key=source.key)
        try:
            result.posts = await source.fetch(now)
        except Exception as error:  # one source failing never stops the others
            result.error = str(error)[:300] or type(error).__name__
            log.info("learn_source_failed", source=source.key, error=result.error)
        result.calls = int((time.perf_counter() - started) * 1000)
        return result


def _record(results: list[SourceResult]) -> list[SourceRun]:
    return [
        SourceRun(
            source=f"learn.{result.key}"[:32],
            kind="learn",
            query="collect",
            status="failed" if result.error else "ok",
            results=len(result.posts),
            duration_ms=result.calls,
            error=result.error,
        )
        for result in results
    ]


def _other(name: str, url: str) -> dict[str, str]:
    return {"name": name[:120], "url": url[:1000]}


def _add_other(post: LearnPost, name: str, url: str) -> None:
    others = list(post.other_sources or [])
    known = {canonical_url(item["url"]) for item in others} | {post.canonical_url}
    if canonical_url(url) not in known and len(others) < MAX_OTHER_SOURCES:
        others.append(_other(name, url))
        post.other_sources = others


def merge(post: LearnPost, raw: RawPost) -> None:
    """Another site tells this story: list it, and lead with the official source."""
    if (raw.official or is_official_url(raw.url)) and not post.official:
        _add_other(post, post.source_name, post.url)
        post.url, post.source_name, post.source_key = (
            raw.url[:1000],
            raw.source_name,
            raw.source_key,
        )
        post.official = True
    else:
        _add_other(post, raw.source_name, raw.url)
    for name, url in raw.extra_sources:
        _add_other(post, name, url)


def _is_web_link(url: str) -> bool:
    return url[:8].lower().startswith(("http://", "https://"))


def web_links_only(raw: RawPost) -> RawPost | None:
    """The post with only web links, or None when its own link isn't one. Every link a
    post carries ends up in an href on the page, so nothing else gets stored."""
    if not _is_web_link(raw.url):
        return None
    extra = tuple((name, url) for name, url in raw.extra_sources if _is_web_link(url))
    return raw if extra == raw.extra_sources else replace(raw, extra_sources=extra)


def new_post(raw: RawPost, canonical: str, now: datetime) -> LearnPost:
    post = LearnPost(
        canonical_url=canonical,
        url=raw.url[:1000],
        title=raw.title[:300],
        source_key=raw.source_key[:48],
        source_kind=raw.source_kind,
        source_name=raw.source_name[:120],
        official=raw.official or is_official_url(raw.url),
        published_at=raw.published_at,
        found_at=now,
        fingerprint=fingerprint(raw.title),
        excerpt=raw.excerpt,
        text=raw.text,
        text_url=raw.text_url,
        hint_groups=list(raw.hint_groups),
        other_sources=[_other(name, url) for name, url in raw.extra_sources],
    )
    return post


async def store(db: AsyncSession, raws: list[RawPost], now: datetime) -> CollectStats:
    stats = CollectStats(found=len(raws))
    recent = list(
        (
            await db.execute(select(LearnPost).where(LearnPost.found_at >= now - STORY_WINDOW))
        ).scalars()
    )
    by_url: dict[str, LearnPost] = {post.canonical_url: post for post in recent}
    for found in raws:
        raw = web_links_only(found)
        if raw is None:
            stats.skipped_links += 1
            continue
        if raw.published_at and raw.published_at < now - MAX_AGE:
            stats.skipped_old += 1
            continue
        canonical = canonical_url(raw.url)
        existing = by_url.get(canonical)
        if existing is None:
            existing = (
                await db.execute(select(LearnPost).where(LearnPost.canonical_url == canonical))
            ).scalar_one_or_none()
        if existing is not None:
            if existing.source_key != raw.source_key:
                merge(existing, raw)
            continue
        mark = fingerprint(raw.title)
        twin = next((p for p in recent if same_story(p.fingerprint, mark)), None)
        if twin is not None:
            merge(twin, raw)
            stats.merged += 1
            continue
        post = new_post(raw, canonical, now)
        db.add(post)
        recent.append(post)
        by_url[canonical] = post
        stats.new += 1
    return stats


async def collect(now: datetime | None = None) -> CollectStats:
    """Run every source with readers once and store what's new. Never raises for one source."""
    now = now or utcnow()
    async with session_scope() as db:
        followed = await LearnRepository(db).followed_groups()
    sources = registry.enabled_sources(followed)
    gate = asyncio.Semaphore(SOURCE_CONCURRENCY)
    results = await asyncio.gather(*(_run(source, now, gate) for source in sources))
    raws = [post for result in results for post in result.posts]
    async with session_scope() as db:
        stats = await store(db, raws, now)
        db.add_all(_record(results))
    stats.sources = len(results)
    stats.failed = sum(1 for result in results if result.error)
    stats.errors = {result.key: result.error for result in results if result.error}
    log.info(
        "learn_collected",
        sources=stats.sources,
        failed=stats.failed,
        found=stats.found,
        new=stats.new,
        merged=stats.merged,
        skipped_links=stats.skipped_links,
    )
    return stats
