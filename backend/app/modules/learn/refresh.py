"""Check for new posts, on request: the shared collect (if due), then what's new for one person.

* The hourly `learn.collect` run and every refresh take the same Redis lock, so they wait for
  each other instead of collecting twice, and share a "last collected at" time, so a refresh
  right after a collect doesn't collect again.
* Then, for the person: no edition today (or a failed or stuck one) means build it now; a
  build under way is left to finish; otherwise
  up to `LEARN_REFRESH_MAX` posts they haven't been shown are added to today's edition (not
  big updates; summaries first), never past `LEARN_EDITION_SIZE` posts in all. Ranking is
  the edition's own.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from datetime import datetime, timedelta

from redis.exceptions import LockNotOwnedError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import rate_limit
from app.core.clock import local_today, utcnow
from app.core.config import get_settings
from app.core.db import session_scope
from app.core.errors import RateLimitedError
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.modules.auth.models import User
from app.modules.background.schemas import TaskOut
from app.modules.background.service import BackgroundService
from app.modules.learn import edition, summaries
from app.modules.learn.collect import collect
from app.modules.learn.models import EditionStatus, LearnEdition
from app.modules.learn.preferences import background_for, ensure
from app.modules.learn.process import process_pending
from app.modules.learn.ranking import pick
from app.modules.learn.repository import LearnRepository

log = get_logger(__name__)

Stage = Callable[[str], Awaitable[None]]
KIND = "learn.refresh"
LINK = "/daily-read"
LOCK_KEY = "learn:collect:lock"
COLLECTED_KEY = "learn:collected_at"
LOCK_SECONDS = 1_800  # a collect that dies frees the lock after this long
LOCK_WAIT_SECONDS = 120  # a collect takes under a minute; longer means someone is on it
START_LOCK_SECONDS = 30
START_WAIT_SECONDS = 10
BUILD_STUCK_AFTER = timedelta(minutes=15)  # a build takes seconds; this long means it died
REFRESHES_PER_HOUR = 6
LIMIT_MESSAGE = "You've checked for new posts a lot this hour. Try again a little later."
BUSY_MESSAGE = "Tailr is already checking for you. Give it a moment."


def start_lock_key(user_id: uuid.UUID) -> str:
    return f"learn:refresh:start:{user_id}"


@asynccontextmanager
async def _held(key: str, *, expires: float, wait: float) -> AsyncIterator[bool]:
    """Hold a Redis lock (freed after `expires` seconds) for the block: True if it was had
    within `wait` seconds.

    A lock that ran out while the block worked is not an error: the work is done.
    """
    lock = get_redis().lock(key, timeout=expires)
    got = bool(await lock.acquire(blocking_timeout=wait))
    try:
        yield got
    finally:
        if got:
            try:
                await lock.release()
            except LockNotOwnedError:
                log.warning("learn_lock_outlived", key=key)


async def _collected_at() -> datetime | None:
    raw = await get_redis().get(COLLECTED_KEY)
    try:
        return datetime.fromisoformat(str(raw)) if raw else None
    except ValueError:
        return None


async def collect_shared(min_age: timedelta | None = None) -> tuple[int, int]:
    """Collect and process under the shared lock; (new posts, now ready), (0, 0) if skipped.

    With `min_age`, nothing is done when a collect finished more recently than that. When
    another collect holds the lock for longer than `LOCK_WAIT_SECONDS`, this one is skipped.
    """
    async with _held(LOCK_KEY, expires=LOCK_SECONDS, wait=LOCK_WAIT_SECONDS) as got:
        if not got:
            log.info("learn_collect_busy")  # another collect is running; it covers this one
            return 0, 0
        last = await _collected_at()
        if min_age is not None and last is not None and utcnow() - last < min_age:
            return 0, 0
        stats = await collect()
        processed = await process_pending()
        await get_redis().set(COLLECTED_KEY, utcnow().isoformat())
    return stats.new, processed.ready


async def request(db: AsyncSession, user: User) -> TaskOut:
    """Start a refresh. Asking again while one is active returns it and costs nothing.

    One person's requests start one at a time, so a double-click finds the first instead of
    starting (and counting) a second.
    """
    background = BackgroundService(db)
    lock = start_lock_key(user.id)
    async with _held(lock, expires=START_LOCK_SECONDS, wait=START_WAIT_SECONDS) as got:
        if not got:
            raise RateLimitedError(BUSY_MESSAGE)
        running = await background.find_active(user, KIND, {})
        if running is not None:
            return running
        await rate_limit.enforce(
            f"learn-refresh:{user.id}",
            limit=REFRESHES_PER_HOUR,
            window_seconds=3600,
            message=LIMIT_MESSAGE,
        )
        return await background.start(user, KIND, "Checking for new posts", {}, link=LINK)


async def _edition_to_build(user_id: uuid.UUID, timezone: str) -> tuple[uuid.UUID | None, bool]:
    """(edition to build now, whether today's edition is already built); (None, False)
    when the person has no Learn settings."""
    async with session_scope() as db:
        user = await db.get(User, user_id)
        if user is None:
            return None, False
        row = await ensure(db, user, await background_for(db, user))
        if row is None:
            return None, False
        repo = LearnRepository(db)
        day = local_today(timezone)
        current = await repo.edition(user_id, day)
        if current is None:
            return await repo.start_edition(user_id, day, row.depth, row.language), False
        stuck = (
            current.status == EditionStatus.BUILDING
            and current.updated_at < utcnow() - BUILD_STUCK_AFTER
        )
        if current.status == EditionStatus.FAILED or stuck:
            current.status = EditionStatus.BUILDING
            return current.id, False
        if current.status == EditionStatus.BUILDING:
            return None, False  # the build under way covers it; building twice pays twice
        return None, True


async def _shown_count(user_id: uuid.UUID, edition_id: uuid.UUID) -> int:
    async with session_scope() as db:
        return len(await LearnRepository(db).edition_posts(user_id, edition_id))


async def _add_new(user_id: uuid.UUID, timezone: str) -> int:
    now = utcnow()
    async with session_scope() as db:
        today = await LearnRepository(db).edition(user_id, local_today(timezone))
        if today is None:
            return 0
        edition_id = today.id
        room = await edition.room_in(db, edition_id)
    if room == 0:
        return 0  # today's edition is full
    found = await edition.gather(user_id, now)
    if found is None:
        return 0
    settings = found.settings
    limit = min(get_settings().learn_refresh_max, room)
    chosen = pick(found.candidates, found.reader, now, limit=limit, twins=found.twins)
    if not chosen:
        return 0
    await summaries.ensure_many(
        [c.candidate.post_id for c in chosen], settings.depth, settings.language
    )
    added = await edition._add(user_id, edition_id, chosen, settings, big=False)
    if added:
        async with session_scope() as db:
            row = await db.get(LearnEdition, edition_id)
            if row is not None and row.status == EditionStatus.EMPTY:
                row.status = EditionStatus.READY
    return len(added)


async def _pick_for(user_id: uuid.UUID) -> int:
    async with session_scope() as db:
        user = await db.get(User, user_id)
        timezone = user.timezone if user is not None else ""
    build_id, built = await _edition_to_build(user_id, timezone)
    if build_id is not None:
        await edition.build(build_id)
        return await _shown_count(user_id, build_id)
    return await _add_new(user_id, timezone) if built else 0


async def run(user_id: uuid.UUID, stage: Stage) -> dict[str, int]:
    """The refresh task: `{"added": n}` posts new to this person's edition."""
    await stage("Checking the sources")
    await collect_shared(timedelta(minutes=get_settings().learn_refresh_min_minutes))
    await stage("Picking what's new for you")
    added = await _pick_for(user_id)
    log.info("learn_refreshed", user=str(user_id), added=added)
    return {"added": added}
