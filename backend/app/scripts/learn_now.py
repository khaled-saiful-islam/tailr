"""Fill Learn now: `python -m app.scripts.learn_now` (or `make learn-now`).

Runs what the worker does over a day, at once, with the real sources and the real AI:
collect from every source, read and assess everything new (until the shared daily budget
or `--max-posts`), then build today's edition for everyone who can have one.
"""

from __future__ import annotations

import argparse
import asyncio
import uuid
from dataclasses import dataclass

from sqlalchemy import func, select

from app.core.clock import local_today
from app.core.config import get_settings
from app.core.db import dispose_engine, init_engine, session_scope
from app.core.redis import close_redis
from app.modules.auth.models import User
from app.modules.learn import edition
from app.modules.learn.collect import collect
from app.modules.learn.models import EditionStatus, LearnEdition, LearnUserPost
from app.modules.learn.preferences import background_for, ensure
from app.modules.learn.process import process_pending
from app.modules.learn.repository import LearnRepository

DEFAULT_MAX_POSTS = 300


@dataclass
class Totals:
    ready: int = 0
    dropped: int = 0
    failed: int = 0
    budget_hit: bool = False


async def process_all(max_posts: int) -> Totals:
    totals = Totals()
    batch = get_settings().learn_process_batch
    handled = 0
    while handled < max_posts:
        stats = await process_pending(limit=min(batch, max_posts - handled))
        totals.ready += stats.ready
        totals.dropped += stats.dropped
        totals.failed += stats.failed
        handled += stats.claimed
        print(f"  processed {handled}: {totals.ready} ready, {totals.dropped} dropped", flush=True)
        if stats.stopped_for_budget:
            totals.budget_hit = True
            break
        if stats.claimed == 0:
            break
    return totals


async def start_editions() -> list[tuple[str, uuid.UUID]]:
    """Today's edition for everyone with a CV or Search settings (rebuilt unless ready)."""
    started: list[tuple[str, uuid.UUID]] = []
    async with session_scope() as db:
        users = (await db.execute(select(User).where(User.is_active.is_(True)))).scalars().all()
        repo = LearnRepository(db)
        for user in users:
            settings = await ensure(db, user, await background_for(db, user))
            if settings is None:
                continue
            day = local_today(user.timezone)
            found = await repo.edition(user.id, day)
            if found is None:
                edition_id = await repo.start_edition(
                    user.id, day, settings.depth, settings.language
                )
            elif found.status != EditionStatus.READY:
                found.status, edition_id = EditionStatus.BUILDING, found.id
            else:
                print(f"  {user.email}: today's edition is already ready", flush=True)
                continue
            if edition_id is not None:
                started.append((user.email, edition_id))
    return started


async def run(max_posts: int) -> None:
    print("Collecting from every source…", flush=True)
    found = await collect()
    print(
        f"  {found.sources} sources ({found.failed} failed): {found.found} found, "
        f"{found.new} new, {found.merged} merged into existing stories",
        flush=True,
    )
    for key, error in sorted(found.errors.items()):
        print(f"    {key}: {error[:120]}", flush=True)
    print("Reading and assessing new posts…", flush=True)
    totals = await process_all(max_posts)
    if totals.budget_hit:
        print("  stopped: today's shared AI budget (LEARN_AI_DAILY_TOKENS) is used up", flush=True)
    print("Building today's editions…", flush=True)
    for email, edition_id in await start_editions():
        await edition.build(edition_id)
        async with session_scope() as db:
            built = await db.get(LearnEdition, edition_id)
            count = await db.scalar(
                select(func.count()).where(LearnUserPost.edition_id == edition_id)
            )
        status = built.status if built else "missing"
        print(f"  {email}: {count} posts ({status})", flush=True)


async def _main(max_posts: int) -> None:
    try:
        await run(max_posts)
    finally:
        await close_redis()
        await dispose_engine()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--max-posts", type=int, default=DEFAULT_MAX_POSTS)
    args = parser.parse_args()
    init_engine()
    asyncio.run(_main(args.max_posts))
    print("\nDone. Open Daily Read: http://localhost:8400/daily-read\n")


if __name__ == "__main__":
    main()
