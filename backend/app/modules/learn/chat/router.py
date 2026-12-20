"""The chat routes, under /api/v1/learn. Signed-in only; everything is the person's own."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Request, Response, status
from sse_starlette.sse import EventSourceResponse

from app.api.deps import CurrentUser, DbSession
from app.modules.learn.chat.schemas import AnswerStartedOut, AskIn, ChatOut, ChatsOut
from app.modules.learn.chat.service import ChatService

router = APIRouter()

PING_SECONDS = 15


@router.get("/chats", response_model=ChatsOut)
async def chats(user: CurrentUser, db: DbSession) -> ChatsOut:
    """The person's chats, the one asked in most recently first."""
    return await ChatService(db).chats(user)


@router.get("/posts/{post_id}/chat", response_model=ChatOut)
async def chat(post_id: uuid.UUID, user: CurrentUser, db: DbSession) -> ChatOut:
    """The chat about a post (none before the first question), with its starters."""
    return await ChatService(db).chat(user, post_id)


@router.post(
    "/posts/{post_id}/chat/questions",
    response_model=AnswerStartedOut,
    status_code=status.HTTP_202_ACCEPTED,
)
async def ask(
    post_id: uuid.UUID, data: AskIn, user: CurrentUser, db: DbSession
) -> AnswerStartedOut:
    """Ask a question; the answer is written in the background (follow it live)."""
    return await ChatService(db).ask(user, post_id, data.text)


@router.get("/chat-answers/{answer_id}/live", response_class=EventSourceResponse)
async def follow_answer(
    answer_id: uuid.UUID, request: Request, user: CurrentUser, db: DbSession
) -> EventSourceResponse:
    """The answer's steps and text as server-sent events; a reconnect carries on after
    `Last-Event-ID`, or replays from the start."""
    events = await ChatService(db).live(user, answer_id, request.headers.get("last-event-id"))
    return EventSourceResponse(events, ping=PING_SECONDS, send_timeout=30)


@router.delete("/chats/{chat_id}/messages", status_code=status.HTTP_204_NO_CONTENT)
async def start_over(chat_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    """Delete the chat's questions and answers; the questions asked still count today."""
    await ChatService(db).start_over(user, chat_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
