"""What the chat API sends and takes."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints

MAX_QUESTION_CHARS = 1000


class ChatSourceOut(BaseModel):
    number: int
    name: str
    url: str


class ChatStepOut(BaseModel):
    kind: str  # post, search or read
    label: str
    done: bool


class ChatMessageOut(BaseModel):
    id: uuid.UUID
    role: Literal["question", "answer"]
    text: str
    sources: list[ChatSourceOut]
    steps: list[ChatStepOut]
    follow_ups: list[str]
    status: Literal["writing", "done", "failed"]
    created_at: datetime


class ChatPostOut(BaseModel):
    id: uuid.UUID
    title: str
    url: str
    source_name: str
    published_at: datetime | None
    found_at: datetime


class ChatOut(BaseModel):
    id: uuid.UUID | None  # none until the first question
    post: ChatPostOut
    messages: list[ChatMessageOut]
    starters: list[str]
    questions_left: int
    questions_reset_at: datetime | None


class ChatRowOut(BaseModel):
    id: uuid.UUID
    post: ChatPostOut
    questions: int
    last_question: str
    last_at: datetime


class ChatsOut(BaseModel):
    chats: list[ChatRowOut]


class AskIn(BaseModel):
    text: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_QUESTION_CHARS)
    ]


class AnswerStartedOut(BaseModel):
    chat_id: uuid.UUID
    question: ChatMessageOut
    answer: ChatMessageOut
