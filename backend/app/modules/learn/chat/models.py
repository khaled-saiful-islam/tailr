"""A person's chat about one post, its questions and answers, and each post's starters.

* `learn_chats`: one per person and post. A post with a chat is never cleared from Daily
  Read (`LearnRepository.clear_old`), so the chat can always show it.
* `learn_chat_messages`: a question, or an answer with its sources, steps and follow-ups.
  An answer is saved `writing` first and finished by the `learn.chat_answer` task.
* `learn_chat_starters`: four starter questions per post, depth and language, shared.
"""

from __future__ import annotations

import uuid
from enum import StrEnum
from typing import Any

from sqlalchemy import BigInteger, Identity, Index, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, TimestampMixin
from app.modules.learn.models import _uid


class MessageRole(StrEnum):
    QUESTION = "question"
    ANSWER = "answer"


class MessageStatus(StrEnum):
    WRITING = "writing"
    DONE = "done"
    FAILED = "failed"


class LearnChat(IdMixin, TimestampMixin, Base):
    __tablename__ = "learn_chats"
    __table_args__ = (
        UniqueConstraint("user_id", "post_id", name="uq_learn_chats_user_post"),
        Index("ix_learn_chats_user_updated", "user_id", "updated_at"),
    )

    user_id: Mapped[uuid.UUID] = _uid("users.id")
    post_id: Mapped[uuid.UUID] = _uid("learn_posts.id", index=True)


class LearnChatMessage(IdMixin, TimestampMixin, Base):
    __tablename__ = "learn_chat_messages"

    chat_id: Mapped[uuid.UUID] = _uid("learn_chats.id", index=True)
    # The order messages were added: a question and its answer share a transaction, and so
    # a `created_at`.
    seq: Mapped[int] = mapped_column(BigInteger, Identity(), unique=True)
    role: Mapped[str] = mapped_column(String(10))
    text: Mapped[str] = mapped_column(Text, default="")
    # [{number, name, url}]: the post is 1, then each page read, in order.
    sources: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)
    # [{kind, label, done}]: reading the post, each search, each page.
    steps: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)
    follow_ups: Mapped[list[str]] = mapped_column(JSONB, default=list)
    status: Mapped[str] = mapped_column(String(10), default=MessageStatus.DONE)
    error: Mapped[str | None] = mapped_column(Text)


class LearnChatStarters(TimestampMixin, Base):
    __tablename__ = "learn_chat_starters"

    post_id: Mapped[uuid.UUID] = _uid("learn_posts.id", primary_key=True)
    depth: Mapped[str] = mapped_column(String(12), primary_key=True)
    language: Mapped[str] = mapped_column(String(4), primary_key=True)
    questions: Mapped[list[str]] = mapped_column(JSONB, default=list)
