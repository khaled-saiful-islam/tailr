"""Learn's queries. Services and the edition builder read and write through here."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import Select, and_, delete, exists, func, null, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.modules.auth.models import User
from app.modules.brief.models import Match
from app.modules.jobs.insights import JobInsights
from app.modules.jobs.models import Job
from app.modules.learn.chat.models import LearnChat
from app.modules.learn.models import (
    EditionStatus,
    LearnEdition,
    LearnPiece,
    LearnPieceReport,
    LearnPost,
    LearnSettings,
    LearnSummary,
    LearnUserPost,
    PostStatus,
)
from app.modules.learn.ranking import NEUTRAL_HEART, Candidate

POOL_DAYS = 7
STANDARD_DAYS = 14  # "becoming standard" stays useful longer
POOL_LIMIT = 400
DEMAND_DAYS = 30
CANDIDATE_TEXT = 1_500
PostRow = tuple[LearnUserPost, LearnPost, str | None]


def in_edition_order(rows: list[PostRow], built_at: datetime | None) -> list[PostRow]:
    """An edition's posts as it lists them: big updates (newest first), then what was added
    later in the day (newest first, best first within one batch), then the morning's set
    by rank."""
    big = sorted((r for r in rows if r[0].big), key=lambda r: r[0].added_at, reverse=True)
    rest = [r for r in rows if not r[0].big]
    later = [r for r in rest if built_at is not None and r[0].added_at > built_at]
    morning = [r for r in rest if r not in later]
    return (
        big
        + sorted(later, key=lambda r: (-r[0].added_at.timestamp(), r[0].rank))
        + sorted(morning, key=lambda r: r[0].rank)
    )


class LearnRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ── settings ─────────────────────────────────────────────────────────

    async def settings(self, user_id: uuid.UUID, *, lock: bool = False) -> LearnSettings | None:
        stmt = select(LearnSettings).where(LearnSettings.user_id == user_id)
        if lock:
            stmt = stmt.with_for_update()
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def add_settings(self, values: dict[str, Any]) -> LearnSettings:
        await self.db.execute(insert(LearnSettings).values(**values).on_conflict_do_nothing())
        row = await self.settings(values["user_id"])
        assert row is not None
        return row

    async def followed_groups(self) -> frozenset[str]:
        """The profession groups in the settings of everyone whose account is active."""
        rows = await self.db.execute(
            select(LearnSettings.groups)
            .join(User, User.id == LearnSettings.user_id)
            .where(User.is_active)
        )
        return frozenset(key for groups in rows.scalars() for key in groups)

    # ── editions ─────────────────────────────────────────────────────────

    async def edition(self, user_id: uuid.UUID, day: date) -> LearnEdition | None:
        return (
            await self.db.execute(
                select(LearnEdition).where(
                    LearnEdition.user_id == user_id, LearnEdition.local_date == day
                )
            )
        ).scalar_one_or_none()

    async def start_edition(
        self, user_id: uuid.UUID, day: date, depth: str, language: str
    ) -> uuid.UUID | None:
        """A new building edition for that day, or None when one already exists."""
        return await self.db.scalar(
            insert(LearnEdition)
            .values(
                id=uuid.uuid4(),
                user_id=user_id,
                local_date=day,
                status=EditionStatus.BUILDING,
                depth=depth,
                language=language,
            )
            .on_conflict_do_nothing(constraint="uq_learn_editions_user_date")
            .returning(LearnEdition.id)
        )

    def _posts(self, user_id: uuid.UUID) -> Select[Any]:
        summary = (
            select(LearnSummary.text)
            .where(
                LearnSummary.post_id == LearnUserPost.post_id,
                LearnSummary.depth == LearnUserPost.depth,
                LearnSummary.language == LearnUserPost.language,
            )
            .correlate(LearnUserPost)
            .scalar_subquery()
        )
        return (
            select(LearnUserPost, LearnPost, summary)
            .join(LearnPost, LearnPost.id == LearnUserPost.post_id)
            .where(LearnUserPost.user_id == user_id)
        )

    async def edition_posts(
        self, user_id: uuid.UUID, edition_id: uuid.UUID, built_at: datetime | None = None
    ) -> list[PostRow]:
        """The edition's posts still shown, in its order (`in_edition_order`)."""
        rows = await self.db.execute(
            self._posts(user_id).where(
                LearnUserPost.edition_id == edition_id, LearnUserPost.dismissed_at.is_(None)
            )
        )
        return in_edition_order([(up, post, text) for up, post, text in rows.all()], built_at)

    async def earlier_days(
        self, user_id: uuid.UUID, since: date, before: date
    ) -> list[tuple[date, int]]:
        """The days from `since` up to (not including) `before` whose editions still show
        posts, newest first, each with how many."""
        rows = await self.db.execute(
            select(LearnEdition.local_date, func.count(LearnUserPost.id))
            .join(LearnUserPost, LearnUserPost.edition_id == LearnEdition.id)
            .where(
                LearnEdition.user_id == user_id,
                LearnEdition.local_date >= since,
                LearnEdition.local_date < before,
                LearnUserPost.dismissed_at.is_(None),
            )
            .group_by(LearnEdition.local_date)
            .order_by(LearnEdition.local_date.desc())
        )
        return [(day, int(count)) for day, count in rows.all()]

    async def posts_on(self, user_id: uuid.UUID, days: list[date]) -> list[PostRow]:
        """What those days' editions showed: newest day first, each day in its own order."""
        if not days:
            return []
        rows = await self.db.execute(
            self._posts(user_id)
            .add_columns(LearnEdition.local_date, LearnEdition.built_at)
            .join(LearnEdition, LearnEdition.id == LearnUserPost.edition_id)
            .where(LearnEdition.local_date.in_(days), LearnUserPost.dismissed_at.is_(None))
        )
        found = rows.all()
        built = {day: built_at for *_, day, built_at in found}
        return [
            row
            for day in sorted(built, reverse=True)
            for row in in_edition_order(
                [(up, post, text) for up, post, text, on, _ in found if on == day], built[day]
            )
        ]

    async def saved_posts(self, user_id: uuid.UUID) -> list[PostRow]:
        rows = await self.db.execute(
            self._posts(user_id)
            .where(LearnUserPost.saved_at.is_not(None), LearnUserPost.dismissed_at.is_(None))
            .order_by(LearnUserPost.saved_at.desc())
        )
        return [(up, post, text) for up, post, text in rows.all()]

    async def chatted(self, user_id: uuid.UUID) -> frozenset[uuid.UUID]:
        """The posts this person has a chat about."""
        rows = await self.db.execute(select(LearnChat.post_id).where(LearnChat.user_id == user_id))
        return frozenset(rows.scalars())

    async def user_post(self, user_id: uuid.UUID, post_id: uuid.UUID) -> LearnUserPost | None:
        return (
            await self.db.execute(
                select(LearnUserPost).where(
                    LearnUserPost.user_id == user_id, LearnUserPost.post_id == post_id
                )
            )
        ).scalar_one_or_none()

    async def big_count(self, edition_id: uuid.UUID) -> int:
        count = await self.db.scalar(
            select(func.count()).where(
                LearnUserPost.edition_id == edition_id, LearnUserPost.big.is_(True)
            )
        )
        return int(count or 0)

    # ── the pool ─────────────────────────────────────────────────────────

    async def candidates(
        self,
        user_id: uuid.UUID,
        now: datetime,
        profile_vector: list[float] | None,
        *,
        found_after: datetime | None = None,
        min_big: int | None = None,
    ) -> list[Candidate]:
        """Ready posts this person hasn't been shown, with their similarity scores."""
        shown = exists().where(
            LearnUserPost.user_id == user_id, LearnUserPost.post_id == LearnPost.id
        )
        disliked = aliased(LearnPost)
        disliked_marks = aliased(LearnUserPost)
        near = (
            select(func.max(1 - disliked.embedding.cosine_distance(LearnPost.embedding)))
            .join(disliked_marks, disliked_marks.post_id == disliked.id)
            .where(
                disliked_marks.user_id == user_id,
                disliked_marks.dismissed_at.is_not(None),
                disliked.embedding.is_not(None),
            )
            .correlate(LearnPost)
            .scalar_subquery()
        )
        similarity: Any = (
            (1 - LearnPost.embedding.cosine_distance(profile_vector))
            if profile_vector is not None
            else null()
        )
        conditions = [
            LearnPost.status == PostStatus.READY,
            ~shown,
            or_(
                LearnPost.found_at >= now - timedelta(days=POOL_DAYS),
                and_(
                    LearnPost.label == "becoming_standard",
                    LearnPost.found_at >= now - timedelta(days=STANDARD_DAYS),
                ),
            ),
        ]
        if found_after is not None:
            conditions.append(LearnPost.found_at > found_after)
        if min_big is not None:
            conditions.append(LearnPost.big_score >= min_big)
        opening = func.left(func.coalesce(LearnPost.text, LearnPost.excerpt, ""), CANDIDATE_TEXT)
        rows = await self.db.execute(
            select(*CANDIDATE_COLUMNS, opening, similarity, near)
            .where(*conditions)
            # The most important first, so a busy week can't push big stories out of the pool.
            # A post scored before the heart existed counts as average, as ranking scores it.
            .order_by(
                func.coalesce(LearnPost.heart, NEUTRAL_HEART).desc(), LearnPost.found_at.desc()
            )
            .limit(POOL_LIMIT)
        )
        return [_candidate(row) for row in rows.all()]

    async def demand_skills(self, user_id: uuid.UUID, now: datetime) -> list[list[str]]:
        """The skills each job matched to this person asks for (their wanted jobs)."""
        rows = await self.db.execute(
            select(Job.insights)
            .join(Match, Match.job_id == Job.id)
            .where(
                Match.user_id == user_id,
                Match.created_at >= now - timedelta(days=DEMAND_DAYS),
                Job.insights.is_not(None),
            )
        )
        return [JobInsights.model_validate(row[0]).required_skills for row in rows.all()]

    # ── pieces ───────────────────────────────────────────────────────────

    async def piece(
        self, post_id: uuid.UUID, kind: str, group_key: str, depth: str, language: str
    ) -> LearnPiece | None:
        return (
            await self.db.execute(
                select(LearnPiece).where(
                    LearnPiece.post_id == post_id,
                    LearnPiece.kind == kind,
                    LearnPiece.group_key == group_key,
                    LearnPiece.depth == depth,
                    LearnPiece.language == language,
                )
            )
        ).scalar_one_or_none()

    async def reported(self, piece_id: uuid.UUID, user_id: uuid.UUID) -> bool:
        found = await self.db.scalar(
            select(LearnPieceReport.id).where(
                LearnPieceReport.piece_id == piece_id, LearnPieceReport.user_id == user_id
            )
        )
        return found is not None

    async def report(self, piece_id: uuid.UUID, user_id: uuid.UUID, note: str | None) -> None:
        await self.db.execute(
            insert(LearnPieceReport)
            .values(id=uuid.uuid4(), piece_id=piece_id, user_id=user_id, note=note)
            .on_conflict_do_update(
                constraint="uq_learn_piece_reports_piece_user", set_={"note": note}
            )
        )

    # ── retention ────────────────────────────────────────────────────────

    async def clear_old(self, now: datetime, keep_days: int) -> int:
        saved = exists().where(
            LearnUserPost.post_id == LearnPost.id, LearnUserPost.saved_at.is_not(None)
        )
        chatted = exists().where(LearnChat.post_id == LearnPost.id)
        result = await self.db.execute(
            delete(LearnPost).where(
                LearnPost.found_at < now - timedelta(days=keep_days), ~saved, ~chatted
            )
        )
        await self.db.execute(
            delete(LearnEdition).where(
                LearnEdition.created_at < now - timedelta(days=keep_days * 2)
            )
        )
        return int(result.rowcount or 0)  # type: ignore[attr-defined]


CANDIDATE_COLUMNS = (
    LearnPost.id,
    LearnPost.title,
    LearnPost.topics,
    LearnPost.label,
    LearnPost.source_key,
    LearnPost.source_kind,
    LearnPost.groups,
    LearnPost.for_everyone,
    LearnPost.depth,
    LearnPost.big_score,
    LearnPost.found_at,
)


def _candidate(row: Any) -> Candidate:
    (
        post_id,
        title,
        topics,
        label,
        source_key,
        source_kind,
        groups,
        for_everyone,
        depth,
        big_score,
        found_at,
        opening,
        similarity,
        dislike,
    ) = row
    text = " ".join([title, " ".join(topics or []), opening or ""])
    return Candidate(
        post_id=post_id,
        title=title,
        text=text.casefold(),
        label=label or "worth_learning",
        source_key=source_key,
        source_kind=source_kind,
        groups=tuple(groups or ()),
        for_everyone=bool(for_everyone),
        depth=depth or "using",
        big_score=int(big_score or 0),
        topics=tuple(topics or ()),
        found_at=found_at,
        similarity=float(similarity) if similarity is not None else None,
        not_for_me_similarity=float(dislike) if dislike is not None else None,
    )
