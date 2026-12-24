"""Learn's API: /api/v1/learn. Signed-in only."""

from __future__ import annotations

import hashlib
import uuid
from datetime import date

from fastapi import APIRouter, Request, Response, status

from app.api.deps import CurrentUser, DbSession
from app.modules.background.schemas import TaskOut
from app.modules.learn import refresh
from app.modules.learn.chat.router import router as chat_router
from app.modules.learn.schemas import (
    EarlierOut,
    EditionOut,
    LearnNewsOut,
    LearnSettingsOut,
    LearnSettingsUpdate,
    NotForMeIn,
    PieceOut,
    PieceRequest,
    ProfessionGroupOut,
    ReportIn,
    SavedOut,
)
from app.modules.learn.service import LearnService

router = APIRouter(prefix="/learn", tags=["learn"])


@router.get("/today", response_model=EditionOut)
async def today(user: CurrentUser, db: DbSession) -> EditionOut:
    """Today's edition. The first visit of the day starts building it in the background."""
    return await LearnService(db).today(user)


@router.post("/today/retry", response_model=EditionOut)
async def retry_today(user: CurrentUser, db: DbSession) -> EditionOut:
    """Try again after today's edition couldn't be built (`state: "failed"`)."""
    return await LearnService(db).retry_today(user)


@router.get("/news", response_model=LearnNewsOut)
async def news(user: CurrentUser, db: DbSession) -> LearnNewsOut:
    """Today's edition at a glance, for Home and the menu. Never starts a build."""
    return await LearnService(db).news(user)


@router.get("/earlier", response_model=EarlierOut)
async def earlier(user: CurrentUser, db: DbSession, before: date | None = None) -> EarlierOut:
    """What earlier editions showed, read marks and all, for as long as posts are kept: whole
    days, newest first. `before` is the last page's `next`."""
    return await LearnService(db).earlier(user, before)


@router.post("/seen", status_code=status.HTTP_204_NO_CONTENT)
async def seen(user: CurrentUser, db: DbSession) -> Response:
    """They've opened Learn: what's there now is no longer new."""
    await LearnService(db).seen(user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/refresh", response_model=TaskOut, status_code=status.HTTP_202_ACCEPTED)
async def refresh_posts(user: CurrentUser, db: DbSession) -> TaskOut:
    """Check for new posts now. Asking again while one runs returns the running one."""
    return await refresh.request(db, user)


@router.get("/saved", response_model=SavedOut)
async def saved(user: CurrentUser, db: DbSession) -> SavedOut:
    return await LearnService(db).saved(user)


@router.get("/groups", response_model=list[ProfessionGroupOut])
async def groups(user: CurrentUser) -> list[ProfessionGroupOut]:
    return LearnService.groups()


@router.put("/settings", response_model=LearnSettingsOut)
async def update_settings(
    data: LearnSettingsUpdate, user: CurrentUser, db: DbSession
) -> LearnSettingsOut:
    """Applies from the next edition; today's stays as it is."""
    return await LearnService(db).update_settings(user, data)


@router.put("/posts/{post_id}/saved", status_code=status.HTTP_204_NO_CONTENT)
async def save_post(post_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    await LearnService(db).set_saved(user, post_id, True)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/posts/{post_id}/saved", status_code=status.HTTP_204_NO_CONTENT)
async def unsave_post(post_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    await LearnService(db).set_saved(user, post_id, False)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/posts/{post_id}/not-for-me", status_code=status.HTTP_204_NO_CONTENT)
async def not_for_me(
    post_id: uuid.UUID, data: NotForMeIn, user: CurrentUser, db: DbSession
) -> Response:
    await LearnService(db).not_for_me(user, post_id, data.reason)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/posts/{post_id}/read", status_code=status.HTTP_204_NO_CONTENT)
async def read_post(post_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    """They read it: opened its explainer or the original, or listened. Idempotent; 404
    unless the post was shown to them."""
    await LearnService(db).mark_read(user, post_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/posts/{post_id}/pieces",
    response_model=PieceOut,
    responses={202: {"model": PieceOut, "description": "Being written in the background"}},
)
async def request_piece(
    post_id: uuid.UUID,
    user: CurrentUser,
    db: DbSession,
    response: Response,
    data: PieceRequest | None = None,
) -> PieceOut:
    """200 with a ready shared copy, or 202 while it is written in the background. The
    explainer is the only kind; `data` only checks a kind the client names."""
    piece, ready = await LearnService(db).request_piece(user, post_id)
    response.status_code = status.HTTP_200_OK if ready else status.HTTP_202_ACCEPTED
    return piece


@router.get("/pieces/{piece_id}", response_model=PieceOut)
async def get_piece(piece_id: uuid.UUID, user: CurrentUser, db: DbSession) -> PieceOut:
    return await LearnService(db).piece(user, piece_id)


@router.post("/pieces/{piece_id}/report", status_code=status.HTTP_204_NO_CONTENT)
async def report_piece(
    piece_id: uuid.UUID, data: ReportIn, user: CurrentUser, db: DbSession
) -> Response:
    """Hides the piece for you and keeps the report for review."""
    await LearnService(db).report(user, piece_id, data.note)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


def _audio(data: bytes, request: Request) -> Response:
    """MP3 the browser checks back on every play: a copy it already has comes back as an
    empty 304, and a new reading (a better voice, pace or wording) is heard at once."""
    tag = f'"{hashlib.sha256(data).hexdigest()[:32]}"'
    headers = {"Cache-Control": "private, no-cache", "ETag": tag}
    if request.headers.get("if-none-match") == tag:
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
    return Response(content=data, media_type="audio/mpeg", headers=headers)


@router.get(
    "/posts/{post_id}/audio",
    response_class=Response,
    responses={200: {"content": {"audio/mpeg": {}}}},
)
async def post_audio(
    post_id: uuid.UUID, request: Request, user: CurrentUser, db: DbSession
) -> Response:
    """The post's summary read aloud (MP3)."""
    return _audio(await LearnService(db).post_audio(user, post_id), request)


@router.get(
    "/pieces/{piece_id}/audio",
    response_class=Response,
    responses={200: {"content": {"audio/mpeg": {}}}},
)
async def piece_audio(
    piece_id: uuid.UUID, request: Request, user: CurrentUser, db: DbSession
) -> Response:
    """A ready explainer read aloud (MP3)."""
    return _audio(await LearnService(db).piece_audio(user, piece_id), request)


router.include_router(chat_router)
