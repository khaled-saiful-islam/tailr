"""Learn's background work: collect hourly, build editions each morning, big updates, tidy up."""

from __future__ import annotations

import uuid

from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.db import session_scope
from app.core.logging import get_logger
from app.modules.learn import edition, refresh
from app.modules.learn.repository import LearnRepository
from app.worker import broker

log = get_logger(__name__)


@broker.task(task_name="learn.collect", schedule=[{"cron": "7 * * * *"}])
async def collect_and_process() -> int:
    """Every hour: collect from every source, then read and assess what's new.

    Takes the same lock as a refresh, and records the same "collected at" time.
    """
    new, ready = await refresh.collect_shared()
    return new + ready


@broker.task(task_name="learn.build_edition")
async def build_edition(edition_id: str) -> None:
    await edition.build(uuid.UUID(edition_id))


@broker.task(task_name="learn.dispatch_due", schedule=[{"cron": "*/5 * * * *"}])
async def dispatch_due() -> int:
    """Start every edition whose morning has come."""
    started = await edition.dispatch_due()
    for edition_id in started:
        await build_edition.kiq(str(edition_id))
    if started:
        log.info("learn_editions_dispatched", count=len(started))
    return len(started)


@broker.task(task_name="learn.big_updates", schedule=[{"cron": "37 * * * *"}])
async def big_updates() -> int:
    return await edition.big_updates()


@broker.task(task_name="learn.clear_old", schedule=[{"cron": "23 4 * * *"}])
async def clear_old() -> int:
    """Unsaved posts older than `learn_retention_days` (a week) are deleted."""
    async with session_scope() as db:
        removed = await LearnRepository(db).clear_old(utcnow(), get_settings().learn_retention_days)
    log.info("learn_posts_cleared", removed=removed)
    return removed
