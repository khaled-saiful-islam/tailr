"""Learn for one person: today's edition, saved posts, read marks, settings, explainers."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import rate_limit
from app.core.clock import local_today, utcnow, zone
from app.core.config import get_settings
from app.core.errors import ConflictError, NotFoundError, UnprocessableError
from app.modules.auth.models import User
from app.modules.background.models import BackgroundTask, TaskStatus
from app.modules.background.service import BackgroundService
from app.modules.learn import audio
from app.modules.learn.edition import (
    MAX_BUILD_ATTEMPTS,
    allow_one_try,
    gave_up,
    give_up,
    stuck,
)
from app.modules.learn.models import (
    EditionStatus,
    LearnEdition,
    LearnPiece,
    LearnPost,
    LearnSettings,
    LearnSummary,
    LearnUserPost,
    PieceStatus,
)
from app.modules.learn.preferences import (
    apply_update,
    background_for,
    ensure,
    radar_for,
    settings_out,
)
from app.modules.learn.professions import GROUPS, label_for
from app.modules.learn.profile_map import keyword_guess
from app.modules.learn.repository import LearnRepository, PostRow
from app.modules.learn.schedule import next_edition_at
from app.modules.learn.schemas import (
    EarlierOut,
    EditionOut,
    EditionState,
    ExplainerContent,
    LearnNewsOut,
    LearnSettingsOut,
    LearnSettingsUpdate,
    PieceOut,
    PostOut,
    ProfessionGroupOut,
    SavedOut,
    SourceLinkOut,
)
from app.modules.learn.why import picked_for

RETRY_FAILED_AFTER = timedelta(minutes=2)
REBUILD_EMPTY_AFTER = timedelta(hours=1)
STALE_WRITING = timedelta(minutes=10)
PIECES_PER_HOUR = 30
RETRIES_PER_HOUR = 6
NEWS_POSTS = 3
EARLIER_PAGE = 20  # earlier posts come in whole days, at least this many at a time
EXPLAINER = "explainer"  # the only kind of piece since the 30-minute lab was removed
EXPLAINER_MINUTES = 5
WRITE_FAILED = "Something went wrong while writing this. Please try again."
TASK_TITLE = "Writing a 5-min explainer"
RETRY_LIMIT_MESSAGE = "You've tried a lot this hour. Try again a little later."


def is_new(mark: LearnUserPost, seen_at: datetime | None) -> bool:
    """Added after the person last opened Learn (everything, if they never have)."""
    return seen_at is None or mark.added_at > seen_at


def whole_days(days: list[tuple[date, int]], size: int) -> list[date]:
    """The first days (newest first) that together hold at least `size` posts, or all of
    them. A day is never split, so a page keeps its edition's order."""
    picked: list[date] = []
    total = 0
    for day, count in days:
        if total >= size:
            break
        picked = [*picked, day]
        total += count
    return picked


def post_out(
    row: PostRow, *, new: bool = False, chatted: frozenset[uuid.UUID] = frozenset()
) -> PostOut:
    mark, post, summary = row
    return PostOut(
        id=post.id,
        title=post.title,
        url=post.url,
        source_name=post.source_name,
        source_kind=post.source_kind,
        official=bool(post.official),
        published_at=post.published_at,
        found_at=post.found_at,
        label=post.label or "worth_learning",
        summary=summary,
        why=mark.why,
        big=mark.big,
        saved=mark.saved_at is not None,
        new=new,
        read=mark.read_at is not None,
        has_chat=post.id in chatted,
        other_sources=[SourceLinkOut(**item) for item in post.other_sources or []],
    )


def piece_out(piece: LearnPiece) -> PieceOut:
    content: ExplainerContent | None = None
    if piece.status == PieceStatus.READY and piece.content:
        content = ExplainerContent.model_validate(piece.content)
    return PieceOut(
        id=piece.id,
        post_id=piece.post_id,
        kind=piece.kind,
        status=piece.status,
        error=piece.error,
        title=piece.title,
        minutes=piece.minutes,
        content=content,
        sources=[SourceLinkOut(**item) for item in piece.sources or []],
        checked_on=piece.checked_on,
        group_label=label_for(piece.group_key),
        depth=piece.depth,
        language=piece.language,
    )


def _needs_rebuild(edition: LearnEdition, now: datetime) -> bool:
    if edition.status == EditionStatus.BUILDING:
        return stuck(edition, now)
    if edition.status == EditionStatus.FAILED:
        return not gave_up(edition) and edition.updated_at < now - RETRY_FAILED_AFTER
    # Built before anything was in the pool (a quiet night, a fresh install): look again.
    return (
        edition.status == EditionStatus.EMPTY
        and edition.built_at is not None
        and edition.built_at < now - REBUILD_EMPTY_AFTER
    )


async def _queue_build(edition_id: uuid.UUID) -> None:
    from app.modules.learn.tasks import build_edition

    await build_edition.kiq(str(edition_id))


class LearnService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.repo = LearnRepository(db)

    @staticmethod
    def groups() -> list[ProfessionGroupOut]:
        return [ProfessionGroupOut(key=group.key, label=group.label) for group in GROUPS]

    async def _settings(self, user: User) -> tuple[LearnSettings | None, LearnSettingsOut]:
        info = await background_for(self.db, user)
        row = await ensure(self.db, user, info)
        return row, settings_out(row, keyword_guess(info), info)

    async def today(self, user: User) -> EditionOut:
        row, settings = await self._settings(user)
        if row is None:
            return EditionOut(
                state="needs_setup",
                date=None,
                picked_for="",
                next_edition_at=None,
                posts=[],
                settings=settings,
            )
        now = utcnow()
        day = local_today(user.timezone)
        edition = await self.repo.edition(user.id, day)
        if (
            edition is not None
            and stuck(edition, now)
            and edition.build_attempts >= MAX_BUILD_ATTEMPTS
        ):
            give_up(edition)  # the last try died and its job was lost with it
        if edition is None or _needs_rebuild(edition, now):
            if edition is None:
                edition_id = await self.repo.start_edition(user.id, day, row.depth, row.language)
            else:
                edition.status, edition_id = EditionStatus.BUILDING, edition.id
                edition.updated_at = now  # stuck ones too, so the next visit leaves it alone
            await self.db.commit()  # the worker reads it in its own transaction
            if edition_id is not None:
                await _queue_build(edition_id)
            edition = await self.repo.edition(user.id, day)
            if edition is not None:
                await self.db.refresh(edition)
            await self.db.refresh(row)  # the build may have refined the guesses
            _, settings = await self._settings(user)
        assert edition is not None
        return await self._edition_out(user, row, edition, settings, now)

    async def retry_today(self, user: User) -> EditionOut:
        """One more try at an edition that was given up. Anything else is left as it is."""
        edition = await self.repo.edition(user.id, local_today(user.timezone))
        if edition is not None and gave_up(edition):
            await rate_limit.enforce(
                f"learn-retry:{user.id}",
                limit=RETRIES_PER_HOUR,
                window_seconds=3600,
                message=RETRY_LIMIT_MESSAGE,
            )
            await self.db.refresh(edition, with_for_update=True)
            if gave_up(edition):  # a double-click's second press finds it building
                allow_one_try(edition, utcnow())
                edition_id = edition.id
                await self.db.commit()  # the worker reads it in its own transaction
                await _queue_build(edition_id)
                await self.db.refresh(edition)
        return await self.today(user)

    async def _edition_out(
        self,
        user: User,
        row: LearnSettings,
        edition: LearnEdition,
        settings: LearnSettingsOut,
        now: datetime,
    ) -> EditionOut:
        rows = await self.repo.edition_posts(user.id, edition.id, edition.built_at)
        chatted = await self.repo.chatted(user.id)
        # A failed build with tries left is retried on a later visit: it reads as building.
        state: EditionState = "failed" if gave_up(edition) else "building"
        if edition.status in (EditionStatus.READY, EditionStatus.EMPTY):
            state = "ready" if rows or await self._shown(user, edition) else "empty"
        info = await background_for(self.db, user)
        radar = await radar_for(self.db, user)
        upcoming = next_edition_at(radar, user.timezone, now)
        if upcoming.astimezone(zone(user.timezone)).date() <= edition.local_date:
            upcoming = next_edition_at(radar, user.timezone, upcoming + timedelta(minutes=1))
        title = info.title or (info.roles[0] if info.roles else None)
        return EditionOut(
            state=state,
            date=edition.local_date,
            picked_for=edition.picked_for or picked_for(title, list(row.groups), row.depth),
            next_edition_at=upcoming,
            posts=[
                post_out(item, new=is_new(item[0], row.seen_at), chatted=chatted) for item in rows
            ],
            settings=settings,
        )

    async def _shown(self, user: User, edition: LearnEdition) -> bool:
        """Whether the edition had posts (all since put aside with "Not for me")."""
        count = await self.db.scalar(
            select(func.count()).where(
                LearnUserPost.user_id == user.id, LearnUserPost.edition_id == edition.id
            )
        )
        return bool(count)

    async def news(self, user: User) -> LearnNewsOut:
        """Today's edition at a glance. Never starts a build."""
        row = await self.repo.settings(user.id)
        if row is None:
            return LearnNewsOut(state="needs_setup", total=0, unseen=0, unread=0, posts=[])
        edition = await self.repo.edition(user.id, local_today(user.timezone))
        if edition is None or edition.status not in (EditionStatus.READY, EditionStatus.EMPTY):
            waiting: EditionState = "failed" if edition and gave_up(edition) else "building"
            return LearnNewsOut(state=waiting, total=0, unseen=0, unread=0, posts=[])
        rows = await self.repo.edition_posts(user.id, edition.id, edition.built_at)
        chatted = await self.repo.chatted(user.id)
        fresh = [r for r in rows if is_new(r[0], row.seen_at)]
        fresh.sort(key=lambda r: r[0].added_at, reverse=True)
        top = (fresh + [r for r in rows if r not in fresh])[:NEWS_POSTS]
        state: EditionState = "ready" if rows or await self._shown(user, edition) else "empty"
        return LearnNewsOut(
            state=state,
            total=len(rows),
            unseen=len(fresh),
            unread=sum(1 for r in rows if r[0].read_at is None),
            posts=[post_out(r, new=is_new(r[0], row.seen_at), chatted=chatted) for r in top],
        )

    async def earlier(self, user: User, before: date | None = None) -> EarlierOut:
        """What earlier editions showed, read marks and all, for as long as posts are kept:
        whole days, newest first. `before` (the last page's `next`) asks for older days."""
        today = local_today(user.timezone)
        since = today - timedelta(days=get_settings().learn_retention_days)
        days = await self.repo.earlier_days(user.id, since, min(before or today, today))
        picked = whole_days(days, EARLIER_PAGE)
        rows = await self.repo.posts_on(user.id, picked)
        more = len(picked) < len(days)
        chatted = await self.repo.chatted(user.id)
        return EarlierOut(
            posts=[post_out(row, chatted=chatted) for row in rows],
            next=picked[-1] if more else None,
        )

    async def seen(self, user: User) -> None:
        """They've opened Learn: what's there now is no longer new. No settings: nothing to do."""
        row = await self.repo.settings(user.id, lock=True)
        if row is not None:
            row.seen_at = utcnow()

    async def mark_read(self, user: User, post_id: uuid.UUID) -> None:
        """They read it (opened its explainer or the original, or listened). The first time
        is kept. Only a post they were shown, so also one they saved."""
        mark = await self._mark(user, post_id)
        mark.read_at = mark.read_at or utcnow()

    async def post_audio(self, user: User, post_id: uuid.UUID) -> bytes:
        """The post's summary read aloud, in the depth and language they were shown it."""
        mark = await self._mark(user, post_id)
        post = await self.db.get(LearnPost, post_id)
        summary = await self.db.scalar(
            select(LearnSummary.text).where(
                LearnSummary.post_id == post_id,
                LearnSummary.depth == mark.depth,
                LearnSummary.language == mark.language,
            )
        )
        if post is None or mark.dismissed_at is not None or not summary:
            raise NotFoundError("There's nothing to read aloud for this one yet.")
        key = audio.post_key(post_id, mark.depth, mark.language)
        text = audio.post_text(summary)
        return await audio.speak(self.db, user.id, key=key, post_id=post_id, text=text)

    async def piece_audio(self, user: User, piece_id: uuid.UUID) -> bytes:
        """A ready explainer read aloud. Unfinished pieces have nothing to read."""
        piece = await self._visible_piece(user, piece_id)
        mark = await self.repo.user_post(user.id, piece.post_id)
        dismissed = mark is None or mark.dismissed_at is not None  # "Not for me": as for posts
        if dismissed or piece.status != PieceStatus.READY or not piece.content:
            raise NotFoundError("There's nothing to read aloud for this one yet.")
        text = audio.explainer_text(piece.title, ExplainerContent.model_validate(piece.content))
        key = audio.piece_key(piece.id)
        return await audio.speak(self.db, user.id, key=key, post_id=piece.post_id, text=text)

    async def saved(self, user: User) -> SavedOut:
        chatted = await self.repo.chatted(user.id)
        rows = await self.repo.saved_posts(user.id)
        return SavedOut(posts=[post_out(row, chatted=chatted) for row in rows])

    async def update_settings(self, user: User, update: LearnSettingsUpdate) -> LearnSettingsOut:
        row, _ = await self._settings(user)
        if row is None:
            raise UnprocessableError(
                "Add your CV or your job search first, so Daily Read knows what to pick for you.",
                code="needs_setup",
            )
        locked = await self.repo.settings(user.id, lock=True)
        assert locked is not None
        apply_update(locked, update)
        await self.db.flush()
        _, settings = await self._settings(user)
        return settings

    async def _mark(self, user: User, post_id: uuid.UUID) -> LearnUserPost:
        mark = await self.repo.user_post(user.id, post_id)
        if mark is None:
            raise NotFoundError("We couldn't find that post.")
        return mark

    async def set_saved(self, user: User, post_id: uuid.UUID, saved: bool) -> None:
        mark = await self._mark(user, post_id)
        if saved and mark.saved_at is None:
            mark.saved_at = utcnow()
        elif not saved:
            mark.saved_at = None

    async def not_for_me(self, user: User, post_id: uuid.UUID, reason: str | None) -> None:
        mark = await self._mark(user, post_id)
        mark.dismissed_at = mark.dismissed_at or utcnow()
        mark.dismiss_reason = reason
        mark.saved_at = None  # "Not for me" is for good, saved or not

    async def _visible_piece(self, user: User, piece_id: uuid.UUID) -> LearnPiece:
        piece = await self.db.get(LearnPiece, piece_id)
        if (
            piece is None
            or await self.repo.user_post(user.id, piece.post_id) is None
            or await self.repo.reported(piece.id, user.id)
        ):
            raise NotFoundError("We couldn't find that.")
        return piece

    async def piece(self, user: User, piece_id: uuid.UUID) -> PieceOut:
        piece = await self._visible_piece(user, piece_id)
        await self.db.refresh(piece)
        await self._settle(piece)
        return piece_out(piece)

    async def _settle(self, piece: LearnPiece) -> None:
        """A piece whose writing work failed reads as failed, even if the worker died."""
        if piece.status != PieceStatus.WRITING:
            return
        task = (
            await self.db.execute(
                select(BackgroundTask)
                .where(
                    BackgroundTask.kind == f"learn.{piece.kind}",
                    BackgroundTask.input == {"piece_id": str(piece.id)},
                )
                .order_by(BackgroundTask.created_at.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if task is not None and task.status == TaskStatus.FAILED:
            piece.status, piece.error = PieceStatus.FAILED, task.error or WRITE_FAILED

    async def report(self, user: User, piece_id: uuid.UUID, note: str | None) -> None:
        piece = await self._visible_piece(user, piece_id)
        cleaned = " ".join((note or "").split())[:500] or None
        await self.repo.report(piece.id, user.id, cleaned)

    async def request_piece(self, user: User, post_id: uuid.UUID) -> tuple[PieceOut, bool]:
        """The shared piece and whether it was already ready (else it is being written)."""
        await self._mark(user, post_id)
        row, _ = await self._settings(user)
        if row is None:
            raise NotFoundError("We couldn't find that post.")
        group, depth, language = row.groups[0], row.depth, row.language
        piece = await self.repo.piece(post_id, EXPLAINER, group, depth, language)
        if piece is not None:
            await self._settle(piece)
        if piece is not None and await self.repo.reported(piece.id, user.id):
            raise ConflictError(
                "You reported a mistake in this one, so it's hidden for you while we look at it.",
                code="piece_reported",
            )
        now = utcnow()
        if piece is not None and (
            piece.status == PieceStatus.READY
            or (piece.status == PieceStatus.WRITING and piece.updated_at >= now - STALE_WRITING)
        ):
            return piece_out(piece), piece.status == PieceStatus.READY
        await rate_limit.enforce(
            f"learn-pieces:{user.id}",
            limit=PIECES_PER_HOUR,
            window_seconds=3600,
            message="That's a lot of explainers for one hour. Try again a little later.",
        )
        post = await self.db.get(LearnPost, post_id)
        assert post is not None
        if piece is None:
            await self.db.execute(
                insert(LearnPiece)
                .values(
                    id=uuid.uuid4(),
                    post_id=post_id,
                    kind=EXPLAINER,
                    group_key=group,
                    depth=depth,
                    language=language,
                    status=PieceStatus.WRITING,
                    title=post.title,
                    minutes=EXPLAINER_MINUTES,
                    sources=[],
                    created_by=user.id,
                )
                .on_conflict_do_nothing(constraint="uq_learn_pieces_key")
            )
            piece = await self.repo.piece(post_id, EXPLAINER, group, depth, language)
            assert piece is not None
        else:
            piece.status, piece.error, piece.updated_at = PieceStatus.WRITING, None, now
        await BackgroundService(self.db).start(
            user,
            f"learn.{EXPLAINER}",
            f"{TASK_TITLE}: {post.title}",
            {"piece_id": str(piece.id)},
            link=f"/daily-read/{post_id}/{EXPLAINER}",
        )
        await self.db.refresh(piece)
        return piece_out(piece), False
