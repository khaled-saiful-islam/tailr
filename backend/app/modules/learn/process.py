"""Process each new post once: read it, embed it, spot repeats, and assess it with one AI pass.

All of this is shared work on the system account (no person), capped daily in
`budget.py`. A post that isn't learnable, is too thin, an ad, or older than a week (unless
it is becoming standard) never enters an edition.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import or_, select, update

from app.ai.client import get_ai
from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.db import session_scope
from app.core.errors import AppError
from app.core.logging import get_logger
from app.modules.learn import prompts
from app.modules.learn.ai_schemas import Assessment
from app.modules.learn.budget import SharedBudgetExhaustedError, ensure_shared_budget
from app.modules.learn.collect import merge
from app.modules.learn.models import LearnPost, PostStatus
from app.modules.learn.professions import BY_KEY
from app.modules.learn.reader import get_reader
from app.modules.learn.sources.base import RawPost
from app.modules.learn.text import bounded, tidy

log = get_logger(__name__)

MIN_TEXT = 400  # fewer readable characters than this: nothing to learn from
GOOD_TEXT = 1_200  # a source's own text this long needs no page read
MAX_ATTEMPTS = 3
MAX_LINKS = 20
STALE_CLAIM = timedelta(minutes=30)
DUPLICATE_SIMILARITY = 0.93
DUPLICATE_WINDOW = timedelta(days=3)
ASSESS_CHARS = 6_000
EMBED_CHARS = 2_000
MAX_AGE = timedelta(days=7)


@dataclass
class ProcessStats:
    claimed: int = 0
    ready: int = 0
    dropped: int = 0
    failed: int = 0
    stopped_for_budget: bool = False


async def claim(limit: int, now: datetime) -> list[uuid.UUID]:
    """Take a batch of new posts (and ones a crashed worker left behind)."""
    async with session_scope() as db:
        waiting = (
            select(LearnPost.id)
            .where(
                or_(
                    LearnPost.status == PostStatus.NEW,
                    (LearnPost.status == PostStatus.PROCESSING)
                    & (LearnPost.claimed_at < now - STALE_CLAIM),
                )
            )
            .order_by(LearnPost.found_at.desc())
            .limit(limit)
            .with_for_update(skip_locked=True)
        )
        rows = await db.execute(
            update(LearnPost)
            .where(LearnPost.id.in_(waiting))
            .values(status=PostStatus.PROCESSING, claimed_at=now)
            .returning(LearnPost.id)
        )
        return [row[0] for row in rows]


async def _read(post: LearnPost) -> None:
    """Fill in the post's text: its source's own text when long enough, else the page."""
    if post.text and len(post.text) >= GOOD_TEXT:
        return
    target = post.text_url or post.url
    article = await get_reader().read(target, plain=bool(post.text_url))
    if article is None:
        return
    if len(article.text) > len(post.text or ""):
        post.text = article.text
    if article.links:
        known = {link["url"] for link in post.links or []}
        fresh = [link for link in article.links if link["url"] not in known]
        post.links = [*(post.links or []), *fresh][:MAX_LINKS]


def _source_text(post: LearnPost) -> str:
    parts = [post.text or "", post.excerpt or ""]
    return max(parts, key=len)


async def _embed(post: LearnPost) -> list[float]:
    text = f"{post.title}\n\n{_source_text(post)[:EMBED_CHARS]}"
    [vector] = await get_ai().embed([text], purpose="learn.embed", user_id=None)
    return vector


async def _twin(post: LearnPost, vector: list[float]) -> LearnPost | None:
    """An earlier post telling the same story, by meaning rather than wording."""
    async with session_scope() as db:
        distance = LearnPost.embedding.cosine_distance(vector)
        row = (
            await db.execute(
                select(LearnPost.id, distance)
                .where(
                    LearnPost.id != post.id,
                    LearnPost.embedding.is_not(None),
                    LearnPost.status.in_([PostStatus.READY, PostStatus.PROCESSING]),
                    LearnPost.found_at >= post.found_at - DUPLICATE_WINDOW,
                )
                .order_by(distance)
                .limit(1)
            )
        ).first()
    if row is None or 1 - float(row[1]) < DUPLICATE_SIMILARITY:
        return None
    async with session_scope() as db:
        return await db.get(LearnPost, row[0])


async def assess(post: LearnPost) -> Assessment:
    text = _source_text(post)[:ASSESS_CHARS]
    result = await get_ai().structured(
        [
            {"role": "system", "content": prompts.ASSESS_SYSTEM},
            {
                "role": "user",
                "content": f"Title: {post.title}\nSource: {post.source_name}\n\n{text}",
            },
        ],
        Assessment,
        purpose="learn.assess",
        user_id=None,
        temperature=0.0,
        max_tokens=500,
    )
    return result


def apply(post: LearnPost, result: Assessment, now: datetime) -> None:
    """Keep the assessment on the post, and decide whether it may enter editions."""
    post.label = result.label
    post.label_reason = result.label_reason.strip()[:300]
    post.groups = [key for key in dict.fromkeys(result.groups) if key in BY_KEY][:6]
    post.for_everyone = result.for_everyone
    post.depth = "building" if post.source_kind == "arxiv" else result.depth
    post.big_score = max(0, min(100, int(result.big_score)))
    post.topics = tidy(result.topics, limit=8)
    post.processed_at = now
    published = post.published_at or post.found_at
    reason = None
    if not result.learnable:
        reason = "not_learnable"
    elif result.quality != "ok":
        reason = result.quality
    elif published < post.found_at - MAX_AGE and result.label != "becoming_standard":
        reason = "too_old"
    post.status = PostStatus.DROPPED if reason else PostStatus.READY
    post.drop_reason = reason


async def _save(post: LearnPost) -> None:
    async with session_scope() as db:
        await db.merge(post)


async def process_one(post_id: uuid.UUID, now: datetime) -> PostStatus:
    async with session_scope() as db:
        post = await db.get(LearnPost, post_id)
        if post is None:
            return PostStatus.DROPPED
        db.expunge(post)
    try:
        await _read(post)
        text = _source_text(post)
        if len(text) < MIN_TEXT:
            post.status, post.drop_reason, post.processed_at = PostStatus.DROPPED, "no_text", now
            post.text = bounded(post.text, get_settings().learn_text_max_chars) or None
            await _save(post)
            return post.status
        await ensure_shared_budget()
        vector = await _embed(post)
        post.embedding = vector
        twin = await _twin(post, vector)
        if twin is not None:
            merge(twin, _as_raw(post))
            await _save(twin)
            post.status, post.drop_reason, post.processed_at = PostStatus.DROPPED, "duplicate", now
            await _save(post)
            return post.status
        await ensure_shared_budget()
        apply(post, await assess(post), now)
    except SharedBudgetExhaustedError:
        post.status = PostStatus.NEW  # waits for tomorrow's budget
        await _save(post)
        raise
    except AppError as error:
        post.attempts += 1
        post.status = PostStatus.FAILED if post.attempts >= MAX_ATTEMPTS else PostStatus.NEW
        log.info("learn_process_failed", post=str(post.id), error=error.message[:200])
    await _save(post)
    return post.status


def _as_raw(post: LearnPost) -> RawPost:
    return RawPost(
        url=post.url,
        title=post.title,
        source_key=post.source_key,
        source_name=post.source_name,
        source_kind=post.source_kind,
        official=post.official,
        extra_sources=tuple((item["name"], item["url"]) for item in post.other_sources or []),
    )


async def process_pending(limit: int | None = None, now: datetime | None = None) -> ProcessStats:
    """Process a batch of waiting posts, oldest work first; stop when the budget runs out."""
    now = now or utcnow()
    stats = ProcessStats()
    ids = await claim(limit or get_settings().learn_process_batch, now)
    stats.claimed = len(ids)
    for index, post_id in enumerate(ids):
        try:
            status = await process_one(post_id, now)
        except SharedBudgetExhaustedError:
            stats.stopped_for_budget = True
            await _release(ids[index + 1 :])
            log.warning("learn_shared_budget_used", processed=index)
            break
        if status == PostStatus.READY:
            stats.ready += 1
        elif status == PostStatus.DROPPED:
            stats.dropped += 1
        else:
            stats.failed += 1
    log.info("learn_processed", **stats.__dict__)
    return stats


async def _release(ids: list[uuid.UUID]) -> None:
    if not ids:
        return
    async with session_scope() as db:
        await db.execute(
            update(LearnPost)
            .where(LearnPost.id.in_(ids), LearnPost.status == PostStatus.PROCESSING)
            .values(status=PostStatus.NEW, claimed_at=None)
        )
