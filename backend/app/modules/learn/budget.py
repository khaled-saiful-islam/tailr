"""The system account's daily AI cap for shared Learn work (reading posts, summaries).

Shared work belongs to no person, so it runs with `user_id=None` (as `ai_runs` allows) and
is metered here, apart from everyone's own allowance. Explainers and labs are different:
they are written for the person who opened them and count against their allowance.
"""

from __future__ import annotations

from datetime import timedelta

from sqlalchemy import func, select

from app.ai.models import AiRun
from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.db import session_scope

SHARED_PREFIX = "learn."


class SharedBudgetExhaustedError(Exception):
    """Today's shared AI tokens are used up; the work waits for tomorrow."""


async def shared_tokens_today() -> int:
    since = utcnow() - timedelta(days=1)
    async with session_scope() as db:
        total = await db.scalar(
            select(func.coalesce(func.sum(AiRun.prompt_tokens + AiRun.completion_tokens), 0)).where(
                AiRun.user_id.is_(None),
                AiRun.purpose.startswith(SHARED_PREFIX),
                AiRun.created_at >= since,
            )
        )
    return int(total or 0)


async def ensure_shared_budget(reserve: float = 0.0) -> None:
    """Raise when today's shared tokens are used up. Work that can wait (re-scoring old
    posts) passes a `reserve`: the share of the cap it must leave for live processing."""
    cap = get_settings().learn_ai_daily_tokens
    if cap > 0 and await shared_tokens_today() >= cap * (1 - reserve):
        raise SharedBudgetExhaustedError()
