"""Give a short-ad job its full ad, pasted by the person, and measure it again.

Catalog jobs are shared by everyone, so the pasted text never touches the short job: it
becomes a job of its own that only this person's match points to. The match keeps its id, so
the job's page, its place on Jobs and My applications all stay.
"""

from __future__ import annotations

import hashlib
import uuid

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import rate_limit
from app.core.errors import NotFoundError, UnprocessableError
from app.modules.auth.models import User
from app.modules.brief.models import Match
from app.modules.jobs import catalog
from app.modules.jobs.measure import measure, store_description
from app.modules.jobs.models import Job
from app.modules.jobs.paste import MAX_TEXT, MIN_TEXT, PASTES_PER_DAY
from app.modules.profile.document import ProfileDocument
from app.modules.profile.service import ProfileService
from app.modules.sources.base import JobCard
from app.modules.tracker.models import Application


async def precheck_full_ad(
    db: AsyncSession, user: User, match_id: uuid.UUID, text: str
) -> tuple[Match, Job, ProfileDocument]:
    """What can be told at once, before any reading."""
    row = (
        await db.execute(
            select(Match, Job)
            .join(Job, Job.id == Match.job_id)
            .where(Match.id == match_id, Match.user_id == user.id)
        )
    ).first()
    if row is None:
        raise NotFoundError("We couldn't find that job.")
    match, job = row
    if not job.short_ad:
        raise UnprocessableError("Tailr already has this job's full ad.", code="has_full_ad")
    if len(text.strip()) < MIN_TEXT:
        raise UnprocessableError(
            "That's too little to go on. Paste the full job ad.", code="too_short"
        )
    document = await ProfileService(db).document_for(user.id)
    if document is None or document.is_empty:
        raise UnprocessableError(
            "Build your profile first, so Tailr can measure the job.", code="no_profile"
        )
    return match, job, document


def _own_copy(job: Job, user: User, text: str) -> JobCard:
    """The same job with a key of its own, from the person and the text they pasted."""
    digest = hashlib.sha256(f"{user.id}:{text}".encode()).hexdigest()[:24]
    return JobCard(
        source=job.source,
        external_id=f"{job.external_id[:39]}:{digest}",
        url=job.url,
        title=job.title,
        company=job.company,
        location=job.location,
        posted_at=job.posted_at,
        posted_text=job.posted_text,
        salary_text=job.salary_text,
        salary_min=job.salary_min,
        salary_max=job.salary_max,
        work_mode=job.work_mode,
        employment_type=job.employment_type,
        company_logo=job.company_logo,
    )


async def add_full_ad(db: AsyncSession, user: User, match_id: uuid.UUID, text: str) -> None:
    await rate_limit.enforce(
        f"paste:{user.id}",
        limit=PASTES_PER_DAY,
        window_seconds=24 * 3600,
        message="That's a lot of jobs added today. Try again tomorrow.",
    )
    match, short, document = await precheck_full_ad(db, user, match_id, text)
    description = text.strip()[:MAX_TEXT]
    short_id, card = short.id, _own_copy(short, user, description)
    await db.commit()  # catalog writes use their own transactions
    [job_id] = await catalog.ingest([card])
    [job] = await catalog.load([job_id])
    await store_description(job, description)
    parts, review = await measure(db, user, document, job)

    match.job_id, match.score = job_id, parts.score
    match.parts, match.review = parts.as_dict(), review
    await db.execute(
        update(Application)
        .where(Application.user_id == user.id, Application.job_id == short_id)
        .values(job_id=job_id)
    )
    await db.flush()
