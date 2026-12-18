"""Learn's API shapes, exactly as agreed in
docs/superpowers/specs/2026-12-16-learn-api-contract.md."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.modules.learn.professions import BY_KEY
from app.modules.learn.text import tidy

Label = Literal["just_released", "worth_learning", "hot", "becoming_standard", "cutting_edge"]
Depth = Literal["new", "using", "building"]
Language = Literal["en", "ms"]
NotForMeReason = Literal["not_my_field", "too_basic", "too_advanced", "already_know"]
PieceKind = Literal["explainer", "lab"]
PieceStatusOut = Literal["writing", "ready", "failed"]
EditionState = Literal["ready", "building", "empty", "needs_setup"]
ToolCost = Literal["free", "free_tier", "paid"]

LABELS: tuple[str, ...] = (
    "just_released",
    "worth_learning",
    "hot",
    "becoming_standard",
    "cutting_edge",
)
DEPTHS: tuple[str, ...] = ("new", "using", "building")
MAX_TOPICS = 20
MAX_TOPIC_LENGTH = 40
MAX_GROUPS = 2


def tidy_topics(values: list[str]) -> list[str]:
    """Trimmed, de-duplicated (ignoring case), at most 20 of at most 40 characters."""
    return tidy(values, limit=MAX_TOPICS, max_length=MAX_TOPIC_LENGTH)


class ProfessionGroupOut(BaseModel):
    key: str
    label: str


class LearnSettingsOut(BaseModel):
    depth: Depth
    depth_guessed: bool
    topics: list[str]
    language: Language
    groups: list[ProfessionGroupOut]
    groups_guessed: bool
    has_profile: bool


class LearnSettingsUpdate(BaseModel):
    depth: Depth | None = None
    topics: list[str] | None = Field(default=None, max_length=60)
    language: Language | None = None
    groups: list[str] | None = None

    @field_validator("topics")
    @classmethod
    def _topics(cls, values: list[str] | None) -> list[str] | None:
        return None if values is None else tidy_topics(values)

    @field_validator("groups")
    @classmethod
    def _groups(cls, values: list[str] | None) -> list[str] | None:
        if values is None:
            return None
        keys = list(dict.fromkeys(value.strip() for value in values))
        if not 1 <= len(keys) <= MAX_GROUPS:
            raise ValueError("Pick one or two fields.")
        unknown = [key for key in keys if key not in BY_KEY]
        if unknown:
            raise ValueError(f"Unknown field: {', '.join(unknown)}.")
        return keys


class SourceLinkOut(BaseModel):
    name: str
    url: str


class PostOut(BaseModel):
    id: uuid.UUID
    title: str
    url: str
    source_name: str
    published_at: datetime | None
    found_at: datetime
    label: Label
    summary: str | None
    why: str
    big: bool
    saved: bool
    new: bool  # added after the person last opened Learn; never true in Saved
    other_sources: list[SourceLinkOut]


class EditionOut(BaseModel):
    state: EditionState
    date: date | None
    picked_for: str
    next_edition_at: datetime | None
    posts: list[PostOut]
    settings: LearnSettingsOut


class LearnNewsOut(BaseModel):
    """For Home and the menu badge: today's edition at a glance. Never starts a build."""

    state: EditionState
    total: int
    unseen: int
    posts: list[PostOut]


class SavedOut(BaseModel):
    posts: list[PostOut]


class NotForMeIn(BaseModel):
    reason: NotForMeReason | None = None


class PieceRequest(BaseModel):
    kind: PieceKind


class ReportIn(BaseModel):
    note: str | None = Field(default=None, max_length=500)


class ExampleOut(BaseModel):
    field: str
    text: str


class ExplainerContent(BaseModel):
    what_it_is: str
    why_it_matters: str
    example: ExampleOut
    key_points: list[str]


class ToolOut(BaseModel):
    tool: str
    cost: ToolCost
    note: str | None


class StepOut(BaseModel):
    title: str
    detail: str
    code: str | None


class LabContent(BaseModel):
    goal: str
    you_need: list[ToolOut]
    steps: list[StepOut]
    check: list[str]
    interview: str


class PieceOut(BaseModel):
    id: uuid.UUID
    post_id: uuid.UUID
    kind: PieceKind
    status: PieceStatusOut
    error: str | None
    title: str
    minutes: int
    content: ExplainerContent | LabContent | None
    sources: list[SourceLinkOut]
    checked_on: date | None
    group_label: str
    depth: Depth
    language: Language
