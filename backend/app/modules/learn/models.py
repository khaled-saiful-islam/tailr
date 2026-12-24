"""Learn's tables: one shared pool of posts, and what each person sees, keeps and asks for.

* `learn_posts` is shared: collected, read and assessed once, whoever sees it.
* `learn_summaries`, `learn_pieces` and `learn_audio` are shared too, per depth, language
  (and group).
* `learn_settings`, `learn_editions` and `learn_user_posts` are per person.
"""

from __future__ import annotations

import uuid
from datetime import date, datetime
from enum import StrEnum
from typing import Any

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, TimestampMixin

EMBEDDING_DIMENSIONS = 1024


class PostStatus(StrEnum):
    NEW = "new"  # collected, waiting to be read and assessed
    PROCESSING = "processing"  # claimed by a worker
    READY = "ready"  # learnable, passed the bar: may enter editions
    DROPPED = "dropped"  # not learnable, too thin, too old, an ad, or a duplicate
    FAILED = "failed"  # couldn't be processed after a few tries


class EditionStatus(StrEnum):
    BUILDING = "building"
    READY = "ready"
    EMPTY = "empty"
    FAILED = "failed"


class PieceStatus(StrEnum):
    WRITING = "writing"
    READY = "ready"
    FAILED = "failed"


def _uid(target: str, ondelete: str = "CASCADE", **kwargs: Any) -> Mapped[Any]:
    return mapped_column(UUID(as_uuid=True), ForeignKey(target, ondelete=ondelete), **kwargs)


class LearnPost(IdMixin, Base):
    """One story, from its best (official) source, with the same story elsewhere listed."""

    __tablename__ = "learn_posts"
    __table_args__ = (
        UniqueConstraint("canonical_url", name="uq_learn_posts_canonical_url"),
        Index("ix_learn_posts_status_found", "status", "found_at"),
        Index(
            "ix_learn_posts_embedding",
            "embedding",
            postgresql_using="hnsw",
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
    )

    canonical_url: Mapped[str] = mapped_column(String(600))
    url: Mapped[str] = mapped_column(String(1000))
    title: Mapped[str] = mapped_column(String(300))
    source_key: Mapped[str] = mapped_column(String(48))
    source_kind: Mapped[str] = mapped_column(String(16))  # feed|hn|github|hf|arxiv|web
    source_name: Mapped[str] = mapped_column(String(120))
    official: Mapped[bool] = mapped_column(Boolean, default=False)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    found_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # Normalised title words, for spotting the same story told by another site.
    fingerprint: Mapped[str] = mapped_column(String(400), default="")
    excerpt: Mapped[str | None] = mapped_column(Text)
    # Readable source text, bounded: only what's needed to summarise and explain.
    text: Mapped[str | None] = mapped_column(Text)
    # Where to read plain text instead of the page (a README or model card).
    text_url: Mapped[str | None] = mapped_column(String(1000))
    hint_groups: Mapped[list[str]] = mapped_column(JSONB, default=list)
    other_sources: Mapped[list[dict[str, str]]] = mapped_column(JSONB, default=list)

    status: Mapped[PostStatus] = mapped_column(String(16), default=PostStatus.NEW)
    drop_reason: Mapped[str | None] = mapped_column(String(40))
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    claimed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # The AI's one assessment, with a short reason kept for audits.
    label: Mapped[str | None] = mapped_column(String(24))
    label_reason: Mapped[str | None] = mapped_column(String(300))
    groups: Mapped[list[str]] = mapped_column(JSONB, default=list)
    for_everyone: Mapped[bool] = mapped_column(Boolean, default=False)
    depth: Mapped[str | None] = mapped_column(String(12))
    big_score: Mapped[int] = mapped_column(Integer, default=0)
    # 0-100: how central the post is to the AI world (None: assessed before it existed).
    heart: Mapped[int | None] = mapped_column(SmallInteger)
    topics: Mapped[list[str]] = mapped_column(JSONB, default=list)
    embedding: Mapped[list[float] | None] = mapped_column(Vector(EMBEDDING_DIMENSIONS))


class LearnSummary(Base):
    """The gist of a post in three or four plain sentences, per depth and language, written
    once and shared."""

    __tablename__ = "learn_summaries"

    post_id: Mapped[uuid.UUID] = _uid("learn_posts.id", primary_key=True)
    depth: Mapped[str] = mapped_column(String(12), primary_key=True)
    language: Mapped[str] = mapped_column(String(4), primary_key=True)
    text: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class LearnSettings(TimestampMixin, Base):
    """A person's Learn choices: guessed from their CV and Search settings, theirs to change."""

    __tablename__ = "learn_settings"

    user_id: Mapped[uuid.UUID] = _uid("users.id", primary_key=True)
    depth: Mapped[str] = mapped_column(String(12))
    depth_guessed: Mapped[bool] = mapped_column(Boolean, default=True)
    topics: Mapped[list[str]] = mapped_column(JSONB, default=list)
    topics_guessed: Mapped[bool] = mapped_column(Boolean, default=True)
    language: Mapped[str] = mapped_column(String(4), default="en")
    groups: Mapped[list[str]] = mapped_column(JSONB, default=list)
    groups_guessed: Mapped[bool] = mapped_column(Boolean, default=True)
    # The guess is made from keywords at once, and refined by the AI once, in the background.
    ai_mapped: Mapped[bool] = mapped_column(Boolean, default=False)
    next_edition_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    # When they last opened Learn: posts added after it are "new".
    seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class LearnEdition(IdMixin, TimestampMixin, Base):
    """A person's set for one local day. Editions replace each other."""

    __tablename__ = "learn_editions"
    __table_args__ = (
        UniqueConstraint("user_id", "local_date", name="uq_learn_editions_user_date"),
    )

    user_id: Mapped[uuid.UUID] = _uid("users.id")
    local_date: Mapped[date] = mapped_column(Date)
    status: Mapped[EditionStatus] = mapped_column(String(12), default=EditionStatus.BUILDING)
    depth: Mapped[str] = mapped_column(String(12))
    language: Mapped[str] = mapped_column(String(4))
    picked_for: Mapped[str] = mapped_column(String(200), default="")
    built_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Tries since the edition was last built, counted before each one starts.
    build_attempts: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    error: Mapped[str | None] = mapped_column(Text)


class LearnUserPost(IdMixin, Base):
    """A post shown to a person (never twice), and what they did with it."""

    __tablename__ = "learn_user_posts"
    __table_args__ = (
        UniqueConstraint("user_id", "post_id", name="uq_learn_user_posts_user_post"),
        Index("ix_learn_user_posts_user_saved", "user_id", "saved_at"),
    )

    user_id: Mapped[uuid.UUID] = _uid("users.id")
    post_id: Mapped[uuid.UUID] = _uid("learn_posts.id", index=True)
    edition_id: Mapped[uuid.UUID | None] = _uid("learn_editions.id", "SET NULL", index=True)
    rank: Mapped[int] = mapped_column(Integer, default=0)
    score: Mapped[int] = mapped_column(Integer, default=0)
    why: Mapped[str] = mapped_column(String(200))
    big: Mapped[bool] = mapped_column(Boolean, default=False)
    depth: Mapped[str] = mapped_column(String(12))
    language: Mapped[str] = mapped_column(String(4))
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    saved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    dismissed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    dismiss_reason: Mapped[str | None] = mapped_column(String(20))
    # The first time they read it: opened its explainer or the original, or listened.
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class LearnPiece(IdMixin, TimestampMixin, Base):
    """A 5-min explainer, written once per (post, kind, group, depth, language) and shared.

    `kind` is always "explainer" now; the 30-min lab is gone.
    """

    __tablename__ = "learn_pieces"
    __table_args__ = (
        UniqueConstraint(
            "post_id", "kind", "group_key", "depth", "language", name="uq_learn_pieces_key"
        ),
    )

    post_id: Mapped[uuid.UUID] = _uid("learn_posts.id")
    kind: Mapped[str] = mapped_column(String(12))
    group_key: Mapped[str] = mapped_column(String(40))
    depth: Mapped[str] = mapped_column(String(12))
    language: Mapped[str] = mapped_column(String(4))
    status: Mapped[PieceStatus] = mapped_column(String(12), default=PieceStatus.WRITING)
    error: Mapped[str | None] = mapped_column(Text)
    title: Mapped[str] = mapped_column(String(300))
    minutes: Mapped[int] = mapped_column(Integer)
    content: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    sources: Mapped[list[dict[str, str]]] = mapped_column(JSONB, default=list)
    # What the checks removed, kept for audits (never shown as content).
    checks: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    checked_on: Mapped[date | None] = mapped_column(Date)
    created_by: Mapped[uuid.UUID | None] = _uid("users.id", "SET NULL")


class LearnPieceReport(IdMixin, Base):
    """Someone reported a mistake: the piece is hidden for them and kept for review."""

    __tablename__ = "learn_piece_reports"
    __table_args__ = (
        UniqueConstraint("piece_id", "user_id", name="uq_learn_piece_reports_piece_user"),
    )

    piece_id: Mapped[uuid.UUID] = _uid("learn_pieces.id")
    user_id: Mapped[uuid.UUID] = _uid("users.id")
    note: Mapped[str | None] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class LearnAudio(IdMixin, Base):
    """Read-aloud audio (MP3), made once per thing read and voice, shared by everyone."""

    __tablename__ = "learn_audio"
    __table_args__ = (UniqueConstraint("key", "voice", name="uq_learn_audio_key_voice"),)

    # What was read: `post:{post_id}:{depth}:{language}` or `piece:{piece_id}`.
    key: Mapped[str] = mapped_column(String(120))
    voice: Mapped[str] = mapped_column(String(40))
    post_id: Mapped[uuid.UUID] = _uid("learn_posts.id", index=True)
    data: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
