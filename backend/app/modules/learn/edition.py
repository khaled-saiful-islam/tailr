"""Editions: each person's set for the day, ranked from the shared pool, plus big updates.

* Built at the person's morning (with their daily job update; 7:00 their time if none) by
  `dispatch_due`, or in the background on their first visit of the day.
* Up to `LEARN_EDITION_SIZE` posts above the bar; fewer on a thin day, none padded in.
  "Check for new posts" only fills the room left (`room_in`); big updates come on top.
* Each candidate carries its "AI heart" and how many other sites tell its story
  (`with_signals`), the main weights of the ranking.
* A post is never shown to the same person twice (`learn_user_posts` is unique), nor is a
  story: of candidates telling one story (`stories.same_story`) only the best is picked, and
  none telling a story the person was shown in the last `stories.WINDOW` (`one_per_story`).
* Summaries are written during the build, once per (post, depth, language), and shared.
* A build that goes wrong is tried `MAX_BUILD_ATTEMPTS` times in all, then given up
  (`gave_up`): the page says so and offers Try again. Each try is counted before it starts,
  so one that takes the worker down with it counts too; the queue hands that job out again
  after about 10 to 15 minutes.
* Big updates: hourly, at most `LEARN_BIG_UPDATES_PER_DAY` a day, each rings the bell.
"""

from __future__ import annotations

import uuid
from collections import defaultdict
from collections.abc import Mapping
from dataclasses import dataclass, replace
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.core.clock import local_today, utcnow
from app.core.config import get_settings
from app.core.db import session_scope
from app.core.logging import get_logger
from app.modules.auth.models import User
from app.modules.learn import stories, summaries
from app.modules.learn.models import (
    EditionStatus,
    LearnEdition,
    LearnPost,
    LearnSettings,
    LearnUserPost,
)
from app.modules.learn.preferences import background_for, radar_for, refine
from app.modules.learn.ranking import BAR, Candidate, Reader, Scored, pick
from app.modules.learn.repository import LearnRepository
from app.modules.learn.schedule import next_edition_at
from app.modules.learn.text import canonical_url
from app.modules.learn.why import demand, picked_for, why_line, why_lines
from app.modules.matching.profile_vector import profile_vector
from app.modules.notifications.service import notify

log = get_logger(__name__)

DISPATCH_BATCH = 100
BIG_KIND = "learn.big_update"
MAX_BUILD_ATTEMPTS = 3
# A build takes seconds. The queue hands a dead worker's job out again within 15 minutes, so
# one that hasn't moved for longer has lost its job.
BUILD_STUCK_AFTER = timedelta(minutes=20)
TRY_UNDER_WAY = timedelta(minutes=5)
STOPPED = "The build stopped before it finished."
Twins = Mapping[uuid.UUID, frozenset[uuid.UUID]]  # each candidate's twins among the others


def reader_from(settings: LearnSettings, skills: list[list[str]]) -> Reader:
    return Reader(
        groups=tuple(settings.groups),
        depth=settings.depth,
        topics=tuple(settings.topics),
        demand=demand(skills),
    )


async def _add(
    user_id: uuid.UUID,
    edition_id: uuid.UUID,
    chosen: list[Scored],
    settings: LearnSettings,
    *,
    big: bool,
) -> list[uuid.UUID]:
    """Record the posts as shown to this person; returns the ones actually added."""
    added: list[uuid.UUID] = []
    groups = tuple(settings.groups)
    lines = why_lines(chosen, groups)
    stamp = utcnow()  # one moment for the batch, so its order is by rank
    async with session_scope() as db:
        for rank, item in enumerate(chosen):
            post_id = await db.scalar(
                insert(LearnUserPost)
                .values(
                    id=uuid.uuid4(),
                    user_id=user_id,
                    post_id=item.candidate.post_id,
                    edition_id=edition_id,
                    rank=rank,
                    score=int(item.score * 1000),
                    why=lines[rank][:200],
                    big=big,
                    depth=settings.depth,
                    language=settings.language,
                    added_at=stamp,
                )
                .on_conflict_do_nothing(constraint="uq_learn_user_posts_user_post")
                .returning(LearnUserPost.post_id)
            )
            if post_id is not None:
                added.append(post_id)
    return added


@dataclass(frozen=True)
class Gathered:
    """What ranking needs for one person: the pool they haven't seen, and who they are."""

    settings: LearnSettings
    reader: Reader
    candidates: list[Candidate]
    title: str | None
    twins: Twins


async def with_signals(db: AsyncSession, candidates: list[Candidate]) -> list[Candidate]:
    """The candidates, each with its heart and the number of other sites telling its story."""
    if not candidates:
        return candidates
    rows = await db.execute(
        select(
            LearnPost.id,
            LearnPost.heart,
            func.coalesce(func.jsonb_array_length(LearnPost.other_sources), 0),
        ).where(LearnPost.id.in_([c.post_id for c in candidates]))
    )
    signals = {post_id: (heart, int(coverage)) for post_id, heart, coverage in rows.all()}
    return [
        replace(c, heart=signals[c.post_id][0], coverage=signals[c.post_id][1])
        if c.post_id in signals
        else c
        for c in candidates
    ]


async def _seen(db: AsyncSession, user_id: uuid.UUID, now: datetime) -> dict[uuid.UUID, str]:
    """The posts shown to the person lately (set aside or not), with their canonical link."""
    rows = await db.execute(
        select(LearnPost.id, LearnPost.canonical_url)
        .join(LearnUserPost, LearnUserPost.post_id == LearnPost.id)
        .where(
            LearnUserPost.user_id == user_id,
            LearnUserPost.added_at >= now - stories.WINDOW,
        )
    )
    return {post_id: url for post_id, url in rows.all()}


async def _close_pairs(db: AsyncSession, ids: list[uuid.UUID]) -> list[tuple[uuid.UUID, uuid.UUID]]:
    """The pairs of these posts that tell one story (`stories.same_story`)."""
    first, second = aliased(LearnPost), aliased(LearnPost)
    distance = first.embedding.cosine_distance(second.embedding)
    rows = await db.execute(
        select(first.id, first.title, first.source_key, second.id, second.title, second.source_key)
        .add_columns(distance)
        .where(
            first.id.in_(ids),
            second.id.in_(ids),
            first.id < second.id,
            first.embedding.is_not(None),
            second.embedding.is_not(None),
            distance <= 1 - stories.NEAR,
        )
    )
    return [
        (a, b)
        for a, a_title, a_source, b, b_title, b_source, apart in rows.all()
        if stories.same_story(1 - float(apart), a_title, b_title, same_source=a_source == b_source)
    ]


async def _listing(db: AsyncSession, ids: list[uuid.UUID], urls: set[str]) -> set[uuid.UUID]:
    """Of these posts, those listing one of these links under them: a post folded into
    another lives on as a link there."""
    rows = await db.execute(
        select(LearnPost.id, LearnPost.other_sources).where(
            LearnPost.id.in_(ids), func.jsonb_array_length(LearnPost.other_sources) > 0
        )
    )
    return {
        post_id
        for post_id, others in rows.all()
        if any(canonical_url(item.get("url", "")) in urls for item in others or [])
    }


async def one_per_story(
    db: AsyncSession, user_id: uuid.UUID, candidates: list[Candidate], now: datetime
) -> tuple[list[Candidate], Twins]:
    """The candidates less any telling a story the person was shown lately (by meaning and
    name, or by listing a post they saw), and, for each one left, the others telling its
    story, so that no edition, refresh or big update shows one story twice."""
    if not candidates:
        return candidates, {}
    seen = await _seen(db, user_id, now)
    ids = [c.post_id for c in candidates]
    told = await _listing(db, ids, set(seen.values()))
    pairs: defaultdict[uuid.UUID, set[uuid.UUID]] = defaultdict(set)
    for a, b in await _close_pairs(db, [i for i in ids if i not in told] + list(seen)):
        if a in seen or b in seen:
            told.update(i for i in (a, b) if i not in seen)
        else:
            pairs[a].add(b)
            pairs[b].add(a)
    left = [c for c in candidates if c.post_id not in told]
    return left, {post_id: frozenset(others) for post_id, others in pairs.items()}


async def room_in(db: AsyncSession, edition_id: uuid.UUID) -> int:
    """How many more posts the edition may take (every post shown counts, set aside or not)."""
    shown = await db.scalar(
        select(func.count())
        .select_from(LearnUserPost)
        .where(LearnUserPost.edition_id == edition_id)
    )
    return max(0, get_settings().learn_edition_size - int(shown or 0))


async def gather(user_id: uuid.UUID, now: datetime) -> Gathered | None:
    """None when the person is gone or has no Learn settings."""
    async with session_scope() as db:
        user = await db.get(User, user_id)
        repo = LearnRepository(db)
        settings = await repo.settings(user_id)
        if user is None or settings is None:
            return None
        info = await background_for(db, user)
        vector = await profile_vector(user.id) if info.has_profile else None
        candidates = await with_signals(db, await repo.candidates(user.id, now, vector))
        candidates, twins = await one_per_story(db, user.id, candidates, now)
        reader = reader_from(settings, await repo.demand_skills(user.id, now))
        db.expunge(settings)
        title = info.title or (info.roles[0] if info.roles else None)
    return Gathered(settings, reader, candidates, title, twins)


async def _build(edition_id: uuid.UUID) -> None:
    async with session_scope() as db:
        edition = await db.get(LearnEdition, edition_id)
        if edition is None or edition.status != EditionStatus.BUILDING:
            return
        user = await db.get(User, edition.user_id)
        if user is None:
            return
        await refine(db, user)
    now = utcnow()
    found = await gather(edition.user_id, now)
    if found is None:
        return
    settings = found.settings
    async with session_scope() as db:
        room = await room_in(db, edition_id)
    chosen = (
        pick(found.candidates, found.reader, now, limit=room, twins=found.twins) if room else []
    )
    await summaries.ensure_many(
        [c.candidate.post_id for c in chosen], settings.depth, settings.language
    )
    added = await _add(edition.user_id, edition_id, chosen, settings, big=False)
    async with session_scope() as db:
        row = await db.get(LearnEdition, edition_id)
        if row is not None:
            row.status = EditionStatus.READY if added else EditionStatus.EMPTY
            row.depth, row.language = settings.depth, settings.language
            row.picked_for = picked_for(found.title, list(settings.groups), settings.depth)[:200]
            row.built_at = utcnow()
            row.build_attempts, row.error = 0, None
    log.info("learn_edition_built", edition=str(edition_id), posts=len(added))


def gave_up(edition: LearnEdition) -> bool:
    """Whether the build failed and won't be tried again unless the person asks."""
    return edition.status == EditionStatus.FAILED and edition.build_attempts >= MAX_BUILD_ATTEMPTS


def stuck(edition: LearnEdition, now: datetime) -> bool:
    return edition.status == EditionStatus.BUILDING and edition.updated_at < now - BUILD_STUCK_AFTER


def give_up(edition: LearnEdition) -> None:
    edition.status = EditionStatus.FAILED
    edition.error = edition.error or STOPPED
    log.error("learn_edition_given_up", edition=str(edition.id), tries=edition.build_attempts)


def allow_one_try(edition: LearnEdition, now: datetime) -> None:
    """Back to building, with at least one try left."""
    edition.status = EditionStatus.BUILDING
    edition.build_attempts = min(edition.build_attempts, MAX_BUILD_ATTEMPTS - 1)
    edition.updated_at = now


async def _begin(edition_id: uuid.UUID) -> bool:
    """Count this try before the work starts. False when there is nothing to build, or when
    the tries have run out, which is recorded."""
    async with session_scope() as db:
        row = await db.get(LearnEdition, edition_id, with_for_update=True)
        if row is None or row.status != EditionStatus.BUILDING:
            return False
        if row.build_attempts < MAX_BUILD_ATTEMPTS:
            row.build_attempts += 1
            return True
        if row.updated_at < utcnow() - TRY_UNDER_WAY:  # else the last try may still be on it
            give_up(row)
        return False


async def build(edition_id: uuid.UUID) -> None:
    """Build one edition; a failure leaves an honest "failed" behind, never a stuck build."""
    if not await _begin(edition_id):
        return
    try:
        await _build(edition_id)
    except Exception as error:
        log.exception("learn_edition_failed", edition=str(edition_id))
        async with session_scope() as db:
            row = await db.get(LearnEdition, edition_id)
            if row is not None and row.status == EditionStatus.BUILDING:
                row.status = EditionStatus.FAILED
                row.error = str(error)[:500]


async def dispatch_due(now: datetime | None = None) -> list[uuid.UUID]:
    """Start the editions whose morning has come. Safe with several workers (rows locked)."""
    now = now or utcnow()
    started: list[uuid.UUID] = []
    async with session_scope() as db:
        rows = (
            await db.execute(
                select(LearnSettings, User)
                .join(User, User.id == LearnSettings.user_id)
                .where(
                    LearnSettings.next_edition_at.is_not(None),
                    LearnSettings.next_edition_at <= now,
                )
                .with_for_update(of=LearnSettings, skip_locked=True)
                .limit(DISPATCH_BATCH)
            )
        ).all()
        repo = LearnRepository(db)
        for settings, user in rows:
            # Move the clock first, so an edition can never be dispatched twice.
            radar = await radar_for(db, user)
            settings.next_edition_at = next_edition_at(
                radar, user.timezone, now + timedelta(minutes=1)
            )
            if not user.is_active:
                continue
            edition_id = await repo.start_edition(
                user.id, local_today(user.timezone), settings.depth, settings.language
            )
            if edition_id is not None:
                started.append(edition_id)
    return started


async def _big_for(edition: LearnEdition, now: datetime) -> bool:
    config = get_settings()
    async with session_scope() as db:
        repo = LearnRepository(db)
        if await repo.big_count(edition.id) >= config.learn_big_updates_per_day:
            return False
        settings = await repo.settings(edition.user_id)
        if settings is None or edition.built_at is None:
            return False
        candidates = await repo.candidates(
            edition.user_id,
            now,
            None,
            found_after=edition.built_at,
            min_big=config.learn_big_score_min,
        )
        candidates = await with_signals(db, candidates)
        candidates, _ = await one_per_story(db, edition.user_id, candidates, now)
        reader = reader_from(settings, await repo.demand_skills(edition.user_id, now))
        db.expunge(settings)
    # A big update must be big for the person's own field, not just mention a topic.
    relevant = [c for c in candidates if c.for_everyone or set(c.groups) & set(reader.groups)]
    chosen = pick(relevant, reader, now, limit=1, bar=BAR)
    if not chosen:
        return False
    await summaries.ensure_many([chosen[0].candidate.post_id], settings.depth, settings.language)
    added = await _add(edition.user_id, edition.id, chosen, settings, big=True)
    if not added:
        return False
    item = chosen[0]
    await notify(
        edition.user_id,
        kind=BIG_KIND,
        title=item.candidate.title,
        body=why_line(item, tuple(settings.groups)),
        link="/daily-read",
    )
    return True


async def big_updates(now: datetime | None = None) -> int:
    """Add at most one big update per person per run to today's edition."""
    now = now or utcnow()
    async with session_scope() as db:
        rows = (
            await db.execute(
                select(LearnEdition, User.timezone, User.is_active)
                .join(User, User.id == LearnEdition.user_id)
                .where(
                    LearnEdition.local_date >= (now - timedelta(days=1)).date(),
                    LearnEdition.status.in_([EditionStatus.READY, EditionStatus.EMPTY]),
                )
            )
        ).all()
        editions = []
        for edition, timezone, active in rows:
            if active and edition.local_date == local_today(timezone):
                db.expunge(edition)
                editions.append(edition)
    added = 0
    for edition in editions:
        try:
            if await _big_for(edition, now):
                added += 1
        except Exception:
            log.exception("learn_big_update_failed", edition=str(edition.id))
    if added:
        log.info("learn_big_updates", added=added)
    return added
