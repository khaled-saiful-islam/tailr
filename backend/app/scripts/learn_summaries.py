"""Write every stored Learn summary again: `python -m app.scripts.learn_summaries`.

For when the way summaries are written changes (a new prompt or length): posts already on
people's pages get the new summary too, not only posts found from now on. One AI call per
stored summary, on the shared budget; each post's read-aloud audio is made again from the
new text the next time someone plays it. A summary that can't be written again keeps its old
text. Safe to run twice.
"""

from __future__ import annotations

import asyncio

from app.core.db import dispose_engine, init_engine
from app.core.redis import close_redis
from app.modules.learn.budget import SharedBudgetExhaustedError
from app.modules.learn.summaries import rewrite_stored


async def run() -> None:
    try:
        rewritten, kept = await rewrite_stored()
    except SharedBudgetExhaustedError:
        print("Nothing written: today's shared AI budget is used up. Run it again tomorrow.")
        return
    print(f"{rewritten} summaries written again, {kept} kept as they were")


async def _main() -> None:
    try:
        await run()
    finally:
        await close_redis()
        await dispose_engine()


def main() -> None:
    init_engine()
    asyncio.run(_main())


if __name__ == "__main__":
    main()
