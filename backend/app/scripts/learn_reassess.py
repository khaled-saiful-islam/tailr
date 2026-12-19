"""Give recent posts their "AI heart": `python -m app.scripts.learn_reassess --days 3`.

Posts assessed before the heart existed have none, so they rank as average. This assesses
again those found in the last `--days` days (ready ones, and ones the older `learnable`
rule dropped) from their stored text: one AI call each on the shared budget, no page reads.
A post that enters editions only now is embedded if it has no embedding, then checked for
a twin (a post telling the same story), as live processing does. Today's editions keep what
they show; editions built from now on use the new hearts. Safe to run twice: a post that
has a heart is skipped.

* `--max N`: assess at most the newest N this run.
* `--reserve 0.5`: stop before less than this share of today's shared AI budget is left,
  so live processing keeps it.
* `--repair`: no assessing. Give ready posts found in the last `--days` days an embedding
  if they have none, then fold each story told by several of them into its best telling
  (`app/modules/learn/stories.py`: official first, then the higher heart, then the one
  people were shown, then the older). For posts an earlier reassess made ready without
  either, and for a pool filled under an older, stricter same-story rule:
  `python -m app.scripts.learn_reassess --repair --days 7` folds all of the editions' pool.
  Safe to run again.
"""

from __future__ import annotations

import argparse
import asyncio

from app.core.clock import utcnow
from app.core.db import dispose_engine, init_engine
from app.core.redis import close_redis
from app.modules.learn.process import REASSESS_RESERVE, reassess, repair_recent, unscored_recent

DEFAULT_DAYS = 3
MAX_RESERVE = 0.9


def _budget_note(reserve: float) -> str:
    if reserve > 0:
        return f"Stopped to keep {reserve:.0%} of today's shared AI budget for live processing."
    return "Stopped: today's shared AI budget is used up."


async def _repair(days: int, reserve: float) -> None:
    stats = await repair_recent(days, utcnow(), reserve=reserve)
    print(
        f"{stats.checked} ready posts checked (found in the last {days} days): "
        f"embedded {stats.embedded}, folded {stats.duplicates} duplicates, "
        f"{stats.failed} failed"
    )
    if stats.stopped_for_budget:
        print(f"{_budget_note(reserve)} Run --repair again later to embed the rest.")


async def run(
    days: int,
    *,
    max_posts: int | None = None,
    reserve: float = REASSESS_RESERVE,
    repair: bool = False,
) -> None:
    if repair:
        await _repair(days, reserve)
        return
    now = utcnow()
    ids = await unscored_recent(days, now)
    print(f"{len(ids)} posts to assess again (found in the last {days} days)")
    taken = ids[:max_posts] if max_posts else ids
    if len(taken) < len(ids):
        print(f"This run takes the newest {len(taken)} (--max {max_posts}).")
    stats = await reassess(taken, now, reserve=reserve)
    print(f"{stats.ready} ready, {stats.dropped} dropped, {stats.failed} failed")
    if stats.stopped_for_budget:
        print(_budget_note(reserve))
    left = len(ids) - stats.ready - stats.dropped
    if left:
        print(f"{left} left: run the command again (later, or tomorrow) to finish.")


def _share(value: str) -> float:
    share = float(value)
    if not 0 <= share <= MAX_RESERVE:
        raise argparse.ArgumentTypeError(f"must be between 0 and {MAX_RESERVE}")
    return share


def _positive(value: str) -> int:
    count = int(value)
    if count < 1:
        raise argparse.ArgumentTypeError("must be 1 or more")
    return count


async def _main(args: argparse.Namespace) -> None:
    try:
        await run(args.days, max_posts=args.max, reserve=args.reserve, repair=args.repair)
    finally:
        await close_redis()
        await dispose_engine()


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--days", type=int, default=DEFAULT_DAYS)
    parser.add_argument("--max", type=_positive, default=None, help="at most this many posts")
    parser.add_argument(
        "--reserve",
        type=_share,
        default=REASSESS_RESERVE,
        help="share of today's shared AI budget to leave for live processing (default 0.5)",
    )
    parser.add_argument(
        "--repair", action="store_true", help="embed and fold twins instead of assessing"
    )
    args = parser.parse_args()
    init_engine()
    asyncio.run(_main(args))


if __name__ == "__main__":
    main()
