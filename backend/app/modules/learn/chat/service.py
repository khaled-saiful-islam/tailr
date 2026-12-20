"""Chats about posts: list them, open one, ask, start over, and follow an answer live.

A chat belongs to one person and one post they were shown. The first question creates it
and saves the post. One answer is written at a time per chat (the chat row is locked while
asking); an answer still `writing` after `STALE` counts as failed, so a lost worker never
blocks a chat. Questions count against a daily limit (a fixed 24-hour window from the
first one) that "Start over" doesn't give back, and against the person's AI allowance.
"""

from __future__ import annotations

import json
import uuid
from collections.abc import AsyncIterator
from datetime import timedelta
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.client import enforce_daily_budget
from app.core import rate_limit
from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.errors import ConflictError, NotFoundError, RateLimitedError
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.modules.auth.models import User
from app.modules.learn.chat import live
from app.modules.learn.chat.answer import FAILED
from app.modules.learn.chat.models import (
    LearnChat,
    LearnChatMessage,
    LearnChatStarters,
    MessageRole,
    MessageStatus,
)
from app.modules.learn.chat.schemas import (
    AnswerStartedOut,
    ChatMessageOut,
    ChatOut,
    ChatPostOut,
    ChatRowOut,
    ChatsOut,
)
from app.modules.learn.chat.starters import DEFAULT_STARTERS
from app.modules.learn.models import LearnPost, LearnSettings
from app.modules.learn.repository import LearnRepository

log = get_logger(__name__)

STALE = timedelta(minutes=10)
DAY_SECONDS = 86_400
STARTERS_LOCK_SECONDS = 600
BUSY = "An answer is still being written in this chat. Give it a moment to finish."
DAILY_LIMIT = "You've asked today's questions. You can ask more within 24 hours."


def _limit_key(user_id: uuid.UUID) -> str:
    return f"learn-chat:{user_id}"


def post_out(post: LearnPost) -> ChatPostOut:
    return ChatPostOut(
        id=post.id,
        title=post.title,
        url=post.url,
        source_name=post.source_name,
        published_at=post.published_at,
        found_at=post.found_at,
    )


def message_out(message: LearnChatMessage) -> ChatMessageOut:
    return ChatMessageOut.model_validate(
        {
            "id": message.id,
            "role": message.role,
            "text": message.text,
            "sources": message.sources or [],
            "steps": message.steps or [],
            "follow_ups": message.follow_ups or [],
            "status": message.status,
            "created_at": message.created_at,
        }
    )


def finished_events(message: LearnChatMessage) -> list[tuple[str, dict[str, Any]]]:
    """A finished answer as the live events that would have written it."""
    if message.status == MessageStatus.FAILED:
        return [("failed", {"message": FAILED})]
    return [
        *[("step", step) for step in message.steps or []],
        ("text", {"delta": message.text}),
        ("sources", {"sources": message.sources or []}),
        ("follow_ups", {"questions": message.follow_ups or []}),
        ("done", {}),
    ]


class ChatService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.repo = LearnRepository(db)

    # ── reading ──────────────────────────────────────────────────────────

    async def chats(self, user: User) -> ChatsOut:
        rows = (
            await self.db.execute(
                select(LearnChat, LearnPost)
                .join(LearnPost, LearnPost.id == LearnChat.post_id)
                .where(LearnChat.user_id == user.id)
            )
        ).all()
        if not rows:
            return ChatsOut(chats=[])
        questions = (
            (
                await self.db.execute(
                    select(LearnChatMessage)
                    .where(
                        LearnChatMessage.chat_id.in_([chat.id for chat, _ in rows]),
                        LearnChatMessage.role == MessageRole.QUESTION,
                    )
                    .order_by(LearnChatMessage.seq)
                )
            )
            .scalars()
            .all()
        )
        asked: dict[uuid.UUID, list[LearnChatMessage]] = {}
        for question in questions:
            asked.setdefault(question.chat_id, []).append(question)
        found = [
            ChatRowOut(
                id=chat.id,
                post=post_out(post),
                questions=len(asked[chat.id]),
                last_question=asked[chat.id][-1].text,
                last_at=asked[chat.id][-1].created_at,
            )
            for chat, post in rows
            if asked.get(chat.id)  # a chat started over and not asked in again is hidden
        ]
        return ChatsOut(chats=sorted(found, key=lambda row: row.last_at, reverse=True))

    async def chat(self, user: User, post_id: uuid.UUID) -> ChatOut:
        post = await self._shown(user, post_id)
        chat = await self._find(user.id, post_id)
        messages = await self._messages(chat.id) if chat else []
        left, reset_at = await self._questions_left(user.id)
        return ChatOut(
            id=chat.id if chat else None,
            post=post_out(post),
            messages=[message_out(m) for m in messages],
            starters=await self._starters(user, post_id),
            questions_left=left,
            questions_reset_at=reset_at,
        )

    async def answer(self, user: User, answer_id: uuid.UUID) -> LearnChatMessage:
        found = (
            await self.db.execute(
                select(LearnChatMessage)
                .join(LearnChat, LearnChat.id == LearnChatMessage.chat_id)
                .where(
                    LearnChatMessage.id == answer_id,
                    LearnChatMessage.role == MessageRole.ANSWER,
                    LearnChat.user_id == user.id,
                )
            )
        ).scalar_one_or_none()
        if found is None:
            raise NotFoundError("We couldn't find that answer.")
        return found

    async def live(
        self, user: User, answer_id: uuid.UUID, after: str | None
    ) -> AsyncIterator[dict[str, str]]:
        """The answer's events for server-sent events; a finished one comes from the database.
        The database is read and let go before the stream starts, since a stream can stay
        open for minutes: it must not hold a pooled connection, or a row lock, meanwhile."""
        message = await self.answer(user, answer_id)
        await self._expire([message])
        finished = (
            None if message.status == MessageStatus.WRITING else list(finished_events(message))
        )
        await self.db.commit()
        await self.db.close()
        return _events(answer_id, after, finished)

    # ── asking ───────────────────────────────────────────────────────────

    async def ask(self, user: User, post_id: uuid.UUID, text: str) -> AnswerStartedOut:
        mark = await self.repo.user_post(user.id, post_id)
        if mark is None:
            raise NotFoundError("We couldn't find that post.")
        await enforce_daily_budget(user.id)
        # Make the chat row first, then lock it: two first questions at once queue on the
        # row, so the second sees the first's answer writing and is refused.
        made = await self._create(user.id, post_id)
        chat = await self._find(user.id, post_id, lock=True)
        assert chat is not None
        messages = await self._messages(chat.id)
        if any(m.status == MessageStatus.WRITING for m in messages):
            raise ConflictError(BUSY, code="chat_busy")
        limit = get_settings().learn_chat_questions_daily
        if (
            await rate_limit.hit(_limit_key(user.id), limit=limit, window_seconds=DAY_SECONDS)
            > limit
        ):
            raise RateLimitedError(DAILY_LIMIT, code="chat_daily_limit")
        if made and mark.saved_at is None:
            mark.saved_at = utcnow()
        question = LearnChatMessage(chat_id=chat.id, role=MessageRole.QUESTION, text=text)
        self.db.add(question)
        await self.db.flush()
        answer = LearnChatMessage(
            chat_id=chat.id, role=MessageRole.ANSWER, status=MessageStatus.WRITING
        )
        self.db.add(answer)
        chat.updated_at = utcnow()
        await self.db.flush()
        ids = (chat.id, question.id, answer.id)
        await self.db.commit()  # the worker reads them in its own transaction
        from app.modules.learn.tasks import chat_answer

        await chat_answer.kiq(str(answer.id))
        asked, answered = await self._reload(ids[1]), await self._reload(ids[2])
        return AnswerStartedOut(
            chat_id=ids[0], question=message_out(asked), answer=message_out(answered)
        )

    async def start_over(self, user: User, chat_id: uuid.UUID) -> None:
        chat = await self.db.get(LearnChat, chat_id, with_for_update=True)
        if chat is None or chat.user_id != user.id:
            raise NotFoundError("We couldn't find that chat.")
        messages = await self._messages(chat.id)
        if any(m.status == MessageStatus.WRITING for m in messages):
            raise ConflictError(BUSY, code="chat_busy")
        await self.db.execute(delete(LearnChatMessage).where(LearnChatMessage.chat_id == chat.id))

    # ── helpers ──────────────────────────────────────────────────────────

    async def _reload(self, message_id: uuid.UUID) -> LearnChatMessage:
        message = await self.db.get(LearnChatMessage, message_id)
        assert message is not None
        await self.db.refresh(message)
        return message

    async def _shown(self, user: User, post_id: uuid.UUID) -> LearnPost:
        post = await self.db.get(LearnPost, post_id)
        if post is None or await self.repo.user_post(user.id, post_id) is None:
            raise NotFoundError("We couldn't find that post.")
        return post

    async def _find(
        self, user_id: uuid.UUID, post_id: uuid.UUID, *, lock: bool = False
    ) -> LearnChat | None:
        query = select(LearnChat).where(LearnChat.user_id == user_id, LearnChat.post_id == post_id)
        if lock:
            query = query.with_for_update()
        return (await self.db.execute(query)).scalar_one_or_none()

    async def _create(self, user_id: uuid.UUID, post_id: uuid.UUID) -> bool:
        """Make the person's chat for this post unless it exists; True if it was made now."""
        made = await self.db.execute(
            insert(LearnChat)
            .values(id=uuid.uuid4(), user_id=user_id, post_id=post_id)
            .on_conflict_do_nothing(constraint="uq_learn_chats_user_post")
            .returning(LearnChat.id)
        )
        return made.scalar_one_or_none() is not None

    async def _messages(self, chat_id: uuid.UUID) -> list[LearnChatMessage]:
        messages = list(
            (
                await self.db.execute(
                    select(LearnChatMessage)
                    .where(LearnChatMessage.chat_id == chat_id)
                    .order_by(LearnChatMessage.seq)
                )
            ).scalars()
        )
        await self._expire(messages)
        return messages

    async def _expire(self, messages: list[LearnChatMessage]) -> None:
        """An answer writing for longer than `STALE` lost its worker: it failed."""
        cutoff = utcnow() - STALE
        for message in messages:
            if message.status == MessageStatus.WRITING and message.updated_at < cutoff:
                message.status = MessageStatus.FAILED
                message.error = "timed out"
        await self.db.flush()

    async def _questions_left(self, user_id: uuid.UUID) -> tuple[int, Any]:
        key = _limit_key(user_id)
        used = await rate_limit.count(key)
        left = max(0, get_settings().learn_chat_questions_daily - used)
        seconds = await rate_limit.resets_in(key)
        return left, (utcnow() + timedelta(seconds=seconds)) if seconds and left == 0 else None

    async def _starters(self, user: User, post_id: uuid.UUID) -> list[str]:
        settings = await self.db.get(LearnSettings, user.id)
        depth, language = (settings.depth, settings.language) if settings else ("using", "en")
        row = await self.db.get(LearnChatStarters, (post_id, depth, language))
        if row is not None:
            return list(row.questions)
        lock = f"learn:chat:starters:{post_id}:{depth}:{language}"
        if await get_redis().set(lock, "1", nx=True, ex=STARTERS_LOCK_SECONDS):
            from app.modules.learn.tasks import chat_starters

            await chat_starters.kiq(str(post_id), depth, language, str(user.id))
        return list(DEFAULT_STARTERS)


async def _events(
    answer_id: uuid.UUID, after: str | None, finished: list[tuple[str, dict[str, Any]]] | None
) -> AsyncIterator[dict[str, str]]:
    if finished is not None:
        for event, data in finished:
            yield {"event": event, "data": json.dumps(data)}
        return
    async for entry_id, event, data in live.follow(answer_id, after=after or "0-0"):
        yield {"id": entry_id, "event": event, "data": json.dumps(data)}
