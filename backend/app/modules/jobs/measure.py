"""Read one job and measure it against one person's profile, right away."""

from __future__ import annotations

from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import utcnow
from app.core.db import session_scope
from app.core.errors import AppError
from app.modules.auth.models import User
from app.modules.jobs import catalog
from app.modules.jobs.models import Job
from app.modules.matching.fit import FitParts, quick_fit, refine
from app.modules.matching.profile_vector import profile_vector
from app.modules.matching.review import review_fit
from app.modules.matching.signals import profile_signals
from app.modules.profile.document import ProfileDocument
from app.modules.profile.service import profile_as_text
from app.modules.radar.service import RadarService
from app.modules.radar.settings import RadarSettings


async def store_description(job: Job, description: str) -> None:
    async with session_scope() as session:
        row = await session.get(Job, job.id)
        if row is not None:
            row.description_text = description
            row.detail_status = "ok"
            row.detail_fetched_at = utcnow()
    job.description_text = description
    job.detail_status = "ok"


async def measure(
    db: AsyncSession, user: User, document: ProfileDocument, job: Job
) -> tuple[FitParts, dict[str, Any]]:
    """The match's parts and its review (the quick one's skills when the AI can't review)."""
    await catalog.read_missing([job], user_id=user.id)
    await catalog.embed_missing([job], user_id=user.id)
    radar = await RadarService(db).settings_for(user.id) or RadarSettings(roles=[job.title])
    quick = quick_fit(job, profile_signals(document), radar, await profile_vector(user.id))
    try:
        review = await review_fit(job, profile_as_text(document), user_id=user.id)
    except AppError:
        return quick.parts, {
            "headline": None,
            "matched": quick.matched_skills,
            "missing": quick.missing_skills,
        }
    parts = refine(
        quick.parts, skill_coverage=review.skill_coverage, experience_fit=review.experience_fit
    )
    return parts, review.model_dump(mode="json")
