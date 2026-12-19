"""Process each new post once: read it, embed it, spot repeats, and assess it with one AI pass.

All of this is shared work on the system account (no person), capped daily in
`budget.py`. A post that isn't learnable, is too thin, an ad, or older than a week (unless
it is becoming standard) never enters an edition. Nor does one whose "AI heart" (how
central it is to the AI world) is under the floor: `LEARN_HEART_FLOOR`, or the lower
`LEARN_HEART_FLOOR_PROFESSION` for a post only for non-tech fields (concrete help for
nurses is rarely central to AI, yet it is what a nurse needs most). A GitHub patch release
needs `LEARN_HEART_PATCH_MIN`.

A post telling a story another post already tells (a twin, by `stories.same_story`; a twin
already folded stands for the post it was folded into) is folded: of the two, the one
`stories.keeper_rank` puts first keeps the story and lists the other under it
(`other_sources`); the other is dropped as a "duplicate". A new post isn't assessed before
that check, so it keeps the story only by being official: then it is assessed first, and
takes the story over once it is ready.

`reassess_recent` assesses again recent posts scored before the heart existed, and
`repair_recent` gives recent ready posts an embedding and a twin check they lack, which also
folds a pool filled before the same-story rule (see `app/scripts/learn_reassess.py`). Both
leave `REASSESS_RESERVE` of the shared budget to live processing.
"""

from __future__ import annotations

import asyncio
import uuid
from dataclasses import dataclass, replace
from datetime import datetime, timedelta

from sqlalchemy import ColumnElement, exists, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.client import get_ai
from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.db import session_scope
from app.core.errors import AppError
from app.core.logging import get_logger
from app.modules.learn import prompts, stories
from app.modules.learn.ai_schemas import Assessment
from app.modules.learn.budget import SharedBudgetExhaustedError, ensure_shared_budget
from app.modules.learn.collect import merge
from app.modules.learn.models import LearnPost, LearnUserPost, PostStatus
from app.modules.learn.professions import BY_KEY
from app.modules.learn.reader import get_reader
from app.modules.learn.sources.base import RawPost
from app.modules.learn.sources.github import is_patch_release
from app.modules.learn.text import bounded, tidy

log = get_logger(__name__)

MIN_TEXT = 400  # fewer readable characters than this: nothing to learn from
GOOD_TEXT = 1_200  # a source's own text this long needs no page read
MAX_ATTEMPTS = 3
STALE_CLAIM = timedelta(minutes=30)
DUPLICATE_WINDOW = stories.WINDOW
TWIN_CHOICES = 8  # the closest posts looked at for one telling the same story
REPAIR_PASSES = 3  # a repair folds again while a pass still folds something
ASSESS_CHARS = 6_000
EMBED_CHARS = 2_000
MAX_AGE = timedelta(days=7)
# The groups of people who build with AI or work in tech: their posts meet the main floor.
CORE_GROUPS = frozenset({"data_ai", "software_engineering"})
# The share of the day's shared AI budget that re-scoring old posts leaves to live work.
REASSESS_RESERVE = 0.5


@dataclass
class ProcessStats:
    claimed: int = 0
    ready: int = 0
    dropped: int = 0
    failed: int = 0
    stopped_for_budget: bool = False


@dataclass
class RepairStats:
    checked: int = 0
    embedded: int = 0
    duplicates: int = 0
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


def _source_text(post: LearnPost) -> str:
    parts = [post.text or "", post.excerpt or ""]
    return max(parts, key=len)


async def _embed(post: LearnPost) -> list[float]:
    text = f"{post.title}\n\n{_source_text(post)[:EMBED_CHARS]}"
    [vector] = await get_ai().embed([text], purpose="learn.embed", user_id=None)
    return vector


async def _embedding(post: LearnPost) -> list[float]:
    """The post's embedding, made now if it has none."""
    if post.embedding is None:
        post.embedding = await _embed(post)
    return post.embedding


def _telling() -> ColumnElement[bool]:
    """Posts that tell a story: ready, being processed, or folded into another."""
    folded = (LearnPost.status == PostStatus.DROPPED) & (LearnPost.drop_reason == "duplicate")
    return LearnPost.status.in_([PostStatus.READY, PostStatus.PROCESSING]) | folded


async def _folded_into(db: AsyncSession, url: str, post: LearnPost) -> LearnPost | None:
    """The post (other than this one) a folded post lives on under, as a listed link."""
    return (
        await db.execute(
            select(LearnPost)
            .where(
                LearnPost.id != post.id,
                LearnPost.status.in_([PostStatus.READY, PostStatus.PROCESSING]),
                LearnPost.other_sources.contains([{"url": url}]),
            )
            .limit(1)
        )
    ).scalar_one_or_none()


async def _twin(post: LearnPost, vector: list[float]) -> LearnPost | None:
    """The other post (ready, or being processed) telling the same story, found within
    `DUPLICATE_WINDOW` of this one: the closest that is close in meaning and named alike
    unless very close (`stories.same_story`). When that is a post folded into another, the
    story is the other's: tellings close to one report but not to the official post still
    join it."""
    # The posts already folded into this one tell its own story: look past them.
    listed = [item["url"] for item in post.other_sources or [] if item.get("url")]
    async with session_scope() as db:
        distance = LearnPost.embedding.cosine_distance(vector)
        rows = await db.execute(
            select(
                LearnPost.id, LearnPost.title, LearnPost.source_key, LearnPost.status, LearnPost.url
            )
            .add_columns(distance)
            .where(
                LearnPost.id != post.id,
                LearnPost.url.not_in(listed),
                LearnPost.embedding.is_not(None),
                _telling(),
                LearnPost.found_at >= post.found_at - DUPLICATE_WINDOW,
                distance <= 1 - stories.NEAR,
            )
            .order_by(distance)
            .limit(TWIN_CHOICES)
        )
        for post_id, title, source_key, status, url, apart in rows.all():
            same_source = source_key == post.source_key
            if not stories.same_story(1 - float(apart), post.title, title, same_source=same_source):
                continue
            if status != PostStatus.DROPPED:
                return await db.get(LearnPost, post_id)
            keeper = await _folded_into(db, url, post)
            if keeper is not None:
                return keeper
        return None


async def _shown(ids: list[uuid.UUID]) -> set[uuid.UUID]:
    """Which of these posts have been shown to anyone."""
    async with session_scope() as db:
        rows = await db.execute(
            select(LearnUserPost.post_id).where(LearnUserPost.post_id.in_(ids)).distinct()
        )
        return {row[0] for row in rows}


async def _keeper(post: LearnPost, twin: LearnPost) -> LearnPost:
    """Which of two posts telling one story keeps it (`stories.keeper_rank`). A post being
    processed elsewhere is never folded from under its worker: it keeps the story."""
    if twin.status != PostStatus.READY:
        return twin
    shown = await _shown([post.id, twin.id])

    def rank(item: LearnPost) -> tuple[bool, int, bool, float]:
        return stories.keeper_rank(
            official=item.official,
            heart=item.heart,
            shown=item.id in shown,
            found_at=item.found_at,
        )

    return post if rank(post) > rank(twin) else twin


def _list_under(keeper: LearnPost, other: LearnPost) -> None:
    """List the other post (and the sites it lists) under the keeper, whose link stays."""
    merge(keeper, replace(_as_raw(other), official=False))


async def _fold(keeper: LearnPost, loser: LearnPost, now: datetime) -> None:
    """The keeper tells the story from now on: list the loser under it, drop the loser, and
    save both."""
    _list_under(keeper, loser)
    loser.status, loser.drop_reason, loser.processed_at = PostStatus.DROPPED, "duplicate", now
    async with session_scope() as db:
        await db.merge(keeper)
        await db.merge(loser)


async def _fold_twin(post: LearnPost, vector: list[float], now: datetime) -> bool:
    """When another post tells the same story, keep the better of the two and fold the
    other into it (both saved). True when one was folded."""
    twin = await _twin(post, vector)
    if twin is None:
        return False
    keeper = await _keeper(post, twin)
    await _fold(keeper, twin if keeper is post else post, now)
    return True


async def _take_over(post: LearnPost, twin_id: uuid.UUID, now: datetime) -> None:
    """An official post, assessed after finding its story told already: once ready, it
    keeps the story and the earlier post folds into it; when it isn't, it is listed under
    the earlier post (and keeps its own drop reason)."""
    twin = await _load(twin_id)
    if twin is None or twin.status != PostStatus.READY:
        return
    if post.status == PostStatus.READY:
        await _fold(post, twin, now)
    else:
        _list_under(twin, post)
        await _save(twin)


def assess_message(post: LearnPost, text: str) -> str:
    """What the assessment reads: the post, and who else tells the same story."""
    lines = [f"Title: {post.title}", f"Source: {post.source_name}"]
    others = [item["name"] for item in post.other_sources or [] if item.get("name")]
    if others:
        lines.append(f"Also told by: {', '.join(others)}")
    return "\n".join(lines) + f"\n\n{text}"


async def assess(post: LearnPost) -> Assessment:
    text = _source_text(post)[:ASSESS_CHARS]
    result = await get_ai().structured(
        [
            {"role": "system", "content": prompts.ASSESS_SYSTEM},
            {"role": "user", "content": assess_message(post, text)},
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
    post.heart = max(0, min(100, int(result.heart)))
    post.processed_at = now
    reason = _drop_reason(post, result)
    post.status = PostStatus.DROPPED if reason else PostStatus.READY
    post.drop_reason = reason


def heart_floor(groups: list[str], *, for_everyone: bool) -> int:
    """The least heart a post needs: lower only when it serves just non-tech fields."""
    settings = get_settings()
    if groups and not for_everyone and not CORE_GROUPS.intersection(groups):
        return settings.learn_heart_floor_profession
    return settings.learn_heart_floor


def _drop_reason(post: LearnPost, result: Assessment) -> str | None:
    heart = post.heart or 0
    published = post.published_at or post.found_at
    if not result.learnable:
        return "not_learnable"
    if result.quality != "ok":
        return result.quality
    if published < post.found_at - MAX_AGE and result.label != "becoming_standard":
        return "too_old"
    if heart < heart_floor(post.groups, for_everyone=post.for_everyone):
        return "low_heart"
    patch = post.source_kind == "github" and is_patch_release(post.title)
    if patch and heart < get_settings().learn_heart_patch_min:
        return "patch_release"
    return None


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
        if twin is not None and await _keeper(post, twin) is twin:
            await _fold(twin, post, now)
            return post.status
        await ensure_shared_budget()
        apply(post, await assess(post), now)
        if twin is not None:
            await _take_over(post, twin.id, now)
    except SharedBudgetExhaustedError:
        post.status = PostStatus.NEW  # waits for tomorrow's budget
        await _save(post)
        raise
    except AppError as error:
        _count_failure(post, error.message)
    except Exception as error:
        # Anything else (a bug, an address no parser expected) is a failed try as well, so one
        # bad post can't stop the batch or come back forever without counting its attempts.
        log.exception("learn_process_crashed", post=str(post.id))
        _count_failure(post, type(error).__name__)
    await _save(post)
    return post.status


def _count_failure(post: LearnPost, reason: str) -> None:
    post.attempts += 1
    post.status = PostStatus.FAILED if post.attempts >= MAX_ATTEMPTS else PostStatus.NEW
    log.info("learn_process_failed", post=str(post.id), error=reason[:200])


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


async def unscored_recent(days: int, now: datetime) -> list[uuid.UUID]:
    """Posts found in the last `days` that were assessed before the heart existed: ready
    ones, and ones the older, narrower `learnable` rule dropped."""
    async with session_scope() as db:
        rows = await db.execute(
            select(LearnPost.id)
            .where(
                LearnPost.found_at >= now - timedelta(days=days),
                LearnPost.heart.is_(None),
                or_(
                    LearnPost.status == PostStatus.READY,
                    (LearnPost.status == PostStatus.DROPPED)
                    & (LearnPost.drop_reason == "not_learnable"),
                ),
            )
            .order_by(LearnPost.found_at.desc())
        )
        return [row[0] for row in rows]


async def _assess_or_none(post: LearnPost) -> Assessment | None:
    try:
        return await assess(post)
    except AppError as error:
        log.info("learn_reassess_failed", post=str(post.id), error=error.message[:200])
        return None


async def _reassessed(post: LearnPost, result: Assessment, now: datetime) -> bool:
    """Keep the new assessment. A post that enters editions only now (it was dropped) or has
    no embedding first gets what live processing gives every post: an embedding and a twin
    check. False when that fails; the post is left as it was, for the next run."""
    was_ready = post.status == PostStatus.READY
    apply(post, result, now)
    if post.status == PostStatus.READY and (not was_ready or post.embedding is None):
        try:
            if await _fold_twin(post, await _embedding(post), now):
                return True  # both saved
        except AppError as error:
            log.info("learn_reassess_failed", post=str(post.id), error=error.message[:200])
            return False
    await _save(post)
    return True


async def _reassess_batch(ids: list[uuid.UUID], now: datetime, stats: ProcessStats) -> None:
    """Assess a few posts again at once from their stored text (no page read). Only the AI
    calls run side by side; the database work stays in order."""
    async with session_scope() as db:
        posts = list((await db.execute(select(LearnPost).where(LearnPost.id.in_(ids)))).scalars())
        db.expunge_all()
    results = await asyncio.gather(*(_assess_or_none(post) for post in posts))
    for post, result in zip(posts, results, strict=True):
        if result is None or not await _reassessed(post, result, now):
            stats.failed += 1
        elif post.status == PostStatus.READY:
            stats.ready += 1
        else:
            stats.dropped += 1


async def reassess(
    ids: list[uuid.UUID],
    now: datetime | None = None,
    concurrency: int = 4,
    *,
    reserve: float = REASSESS_RESERVE,
) -> ProcessStats:
    """Assess these posts again, a few at a time; stop before the shared budget falls under
    `reserve` (the share kept for live processing)."""
    now = now or utcnow()
    stats = ProcessStats(claimed=len(ids))
    for start in range(0, len(ids), concurrency):
        try:
            await ensure_shared_budget(reserve)
        except SharedBudgetExhaustedError:
            stats.stopped_for_budget = True
            log.warning("learn_shared_budget_used", reassessed=stats.ready + stats.dropped)
            break
        await _reassess_batch(ids[start : start + concurrency], now, stats)
    log.info("learn_reassessed", **stats.__dict__)
    return stats


async def reassess_recent(
    days: int = 3, now: datetime | None = None, *, reserve: float = REASSESS_RESERVE
) -> ProcessStats:
    now = now or utcnow()
    return await reassess(await unscored_recent(days, now), now, reserve=reserve)


# ── repair: ready posts without an embedding or a twin check, or folded by an older rule ──


async def ready_recent(days: int, now: datetime) -> list[uuid.UUID]:
    """Ready posts found in the last `days`, those shown to no one first, then newest first.
    Which of two twins keeps the story is `_keeper`'s call, not this order's."""
    shown = exists().where(LearnUserPost.post_id == LearnPost.id)
    async with session_scope() as db:
        rows = await db.execute(
            select(LearnPost.id)
            .where(
                LearnPost.status == PostStatus.READY,
                LearnPost.found_at >= now - timedelta(days=days),
            )
            .order_by(shown, LearnPost.found_at.desc())
        )
        return [row[0] for row in rows]


async def _load(post_id: uuid.UUID) -> LearnPost | None:
    async with session_scope() as db:
        post = await db.get(LearnPost, post_id)
        if post is not None:
            db.expunge(post)
        return post


async def _embed_missing(ids: list[uuid.UUID], stats: RepairStats, reserve: float) -> None:
    for post_id in ids:
        post = await _load(post_id)
        if post is None or post.embedding is not None:
            continue
        try:
            await ensure_shared_budget(reserve)
            post.embedding = await _embed(post)
        except SharedBudgetExhaustedError:
            stats.stopped_for_budget = True
            return
        except AppError as error:
            stats.failed += 1
            log.info("learn_repair_failed", post=str(post.id), error=error.message[:200])
            continue
        await _save(post)
        stats.embedded += 1


async def repair_recent(
    days: int = 3, now: datetime | None = None, *, reserve: float = REASSESS_RESERVE
) -> RepairStats:
    """Give recent ready posts what live processing gives every post: an embedding (made
    first, for all of them), then the twin check, folding each story into its best telling.
    Safe to run again: a post that has both costs no AI call, and a folded pool folds no
    more."""
    now = now or utcnow()
    ids = await ready_recent(days, now)
    stats = RepairStats(checked=len(ids))
    await _embed_missing(ids, stats, reserve)
    for _ in range(REPAIR_PASSES):
        folded = await _fold_pass(ids, now)
        stats.duplicates += folded
        if not folded:
            break
    log.info("learn_repaired", **stats.__dict__)
    return stats


async def _fold_pass(ids: list[uuid.UUID], now: datetime) -> int:
    """One twin check for each post still ready; how many posts were folded. A fold can
    bring two stories' keepers within reach of each other, hence `REPAIR_PASSES`."""
    folded = 0
    for post_id in ids:
        post = await _load(post_id)
        if post is None or post.status != PostStatus.READY or post.embedding is None:
            continue
        if await _fold_twin(post, post.embedding, now):
            folded += 1
    return folded
