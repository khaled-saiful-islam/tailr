"""Writing one chat answer: the model reads the post, may search and read pages, and
answers with numbered sources, its text sent to the live stream as it's written.

Runs in the worker (`learn.chat_answer`), so an answer finishes and is saved even if the
person leaves the page. The database is touched only before and after the model's turns,
never held open while it writes.
"""

from __future__ import annotations

import json
import re
import uuid
from dataclasses import asdict, dataclass, field, replace
from datetime import date
from typing import Any

from pydantic import BaseModel, Field
from sqlalchemy import select

from app.ai.client import Message, get_ai
from app.ai.stream import ToolCall
from app.core.clock import utcnow
from app.core.db import session_scope
from app.core.logging import get_logger
from app.modules.learn import prompts as learn_prompts
from app.modules.learn.chat import live, prompts
from app.modules.learn.chat.models import LearnChat, LearnChatMessage, MessageRole, MessageStatus
from app.modules.learn.chat.tools import MAX_TURNS, TOOLS, Toolbox
from app.modules.learn.models import LearnPost, LearnSettings
from app.modules.learn.professions import label_for

log = get_logger(__name__)

HISTORY = 6
FAILED = "This answer didn't finish. Ask again."
MAX_FOLLOW_UPS, FOLLOW_UP_CHARS = 3, 70
# An earlier answer's [n] meant that answer's own sources; sent back as history, it could
# be reused for a different source in the new answer.
MARKS = re.compile(r"\s*\[\d+(?:\s*,\s*\d+)*\]")


class FollowUps(BaseModel):
    questions: list[str] = Field(default_factory=list)


@dataclass
class _Job:
    """What the answer needs, read before the model starts."""

    user_id: uuid.UUID
    post: LearnPost
    field: str
    depth: str
    language: str
    history: list[tuple[str, str]]
    question: str


@dataclass
class _Progress:
    steps: list[dict[str, Any]] = field(default_factory=list)
    text: list[str] = field(default_factory=list)


def build_messages(
    post: LearnPost,
    *,
    field: str,
    depth: str,
    language: str,
    history: list[tuple[str, str]],
    question: str,
    today: date,
) -> list[Message]:
    system = prompts.ANSWER_SYSTEM.format(
        reader=learn_prompts.reader_words(depth),
        field=field,
        today=today.isoformat(),
        language=learn_prompts.language_name(language),
    )
    published = post.published_at or post.found_at
    the_post = prompts.POST.format(
        title=post.title,
        source=post.source_name,
        day=f", {published:%d %B %Y}" if published else "",
        url=post.url,
        text=post.text or post.excerpt or "",
    )
    messages: list[Message] = [
        {"role": "system", "content": system},
        {"role": "system", "content": the_post},
    ]
    for asked, answered in history[-HISTORY:]:
        messages += [
            {"role": "user", "content": asked},
            {"role": "assistant", "content": MARKS.sub("", answered)},
        ]
    return [*messages, {"role": "user", "content": question}]


async def _job(answer_id: uuid.UUID) -> _Job | None:
    async with session_scope() as db:
        answer = await db.get(LearnChatMessage, answer_id)
        if answer is None or answer.status != MessageStatus.WRITING:
            return None
        chat = await db.get(LearnChat, answer.chat_id)
        assert chat is not None
        post = await db.get(LearnPost, chat.post_id)
        settings = await db.get(LearnSettings, chat.user_id)
        assert post is not None
        earlier = (
            (
                await db.execute(
                    select(LearnChatMessage)
                    .where(LearnChatMessage.chat_id == chat.id, LearnChatMessage.seq < answer.seq)
                    .order_by(LearnChatMessage.seq)
                )
            )
            .scalars()
            .all()
        )
        db.expunge(post)
    history: list[tuple[str, str]] = []
    asked: str | None = None
    for message in earlier:  # each question, then its answer; failed answers are left out
        if message.role == MessageRole.QUESTION:
            asked = message.text
        elif asked is not None:
            if message.status == MessageStatus.DONE:
                history.append((asked, message.text))
            asked = None
    return _Job(
        user_id=chat.user_id,
        post=post,
        field=label_for(settings.groups[0]) if settings and settings.groups else "their work",
        depth=settings.depth if settings else "using",
        language=settings.language if settings else "en",
        history=history,
        question=asked or "",
    )


def _well_formed(call: ToolCall, fallback_id: str) -> ToolCall:
    """The call as it's sent back to the model: always an id and JSON-object arguments, since
    some servers parse earlier turns and refuse a broken one. `Toolbox.run` still sees the
    model's own arguments, so it can say they weren't valid."""
    try:
        parsed = json.loads(call.arguments or "{}")
    except ValueError:
        parsed = None
    arguments = call.arguments if isinstance(parsed, dict) else "{}"
    return replace(call, id=call.id or fallback_id, arguments=arguments)


async def _turns(answer_id: uuid.UUID, job: _Job, progress: _Progress) -> Toolbox:
    """The model's turns, tools and all; returns the toolbox with the sources it found."""

    async def on_step(kind: str, label: str, done: bool) -> None:
        step = {"kind": kind, "label": label, "done": done}
        same = [i for i, s in enumerate(progress.steps) if (s["kind"], s["label"]) == (kind, label)]
        if same:
            progress.steps = [step if i == same[0] else s for i, s in enumerate(progress.steps)]
        else:
            progress.steps = [*progress.steps, step]
        await live.emit(answer_id, "step", step)

    async def on_text(delta: str) -> None:
        progress.text.append(delta)
        await live.emit(answer_id, "text", {"delta": delta})

    now = utcnow()
    box = Toolbox(job.post, now, on_step)
    messages = build_messages(
        job.post,
        field=job.field,
        depth=job.depth,
        language=job.language,
        history=job.history,
        question=job.question,
        today=now.date(),
    )
    await on_step("post", "Reading the post", False)
    for turn_number in range(MAX_TURNS):
        last = turn_number == MAX_TURNS - 1
        turn = await get_ai().converse(
            messages,
            tools=[] if last else TOOLS,
            purpose="learn.chat",
            user_id=job.user_id,
            on_text=on_text,
        )
        if turn_number == 0:
            await on_step("post", "Reading the post", True)
        if not turn.tool_calls or last:
            break
        calls = [
            _well_formed(call, f"call_{turn_number}_{n}") for n, call in enumerate(turn.tool_calls)
        ]
        messages.append(
            {
                "role": "assistant",
                "content": turn.text or None,
                "tool_calls": [
                    {
                        "id": c.id,
                        "type": "function",
                        "function": {"name": c.name, "arguments": c.arguments},
                    }
                    for c in calls
                ],
            }
        )
        for sent, call in zip(calls, turn.tool_calls, strict=True):
            messages.append(
                {"role": "tool", "tool_call_id": sent.id, "content": await box.run(call)}
            )
    return box


async def _follow_ups(job: _Job, text: str) -> list[str]:
    """2 or 3 questions to ask next; none if writing them fails (the answer stands)."""
    messages: list[Message] = [
        {
            "role": "system",
            "content": prompts.FOLLOW_UPS_SYSTEM.format(
                language=learn_prompts.language_name(job.language)
            ),
        },
        {
            "role": "user",
            "content": f"Post: {job.post.title}\n\nAsked: {job.question}\n\nAnswer: {text}",
        },
    ]
    try:
        found = await get_ai().structured(
            messages, FollowUps, purpose="learn.chat.follow_ups", user_id=job.user_id
        )
    except Exception:
        log.warning("learn_chat_follow_ups_failed")
        return []
    questions = [q.strip() for q in found.questions if q.strip()]
    return [q[:FOLLOW_UP_CHARS] for q in questions][:MAX_FOLLOW_UPS]


async def _finish(answer_id: uuid.UUID, **values: Any) -> None:
    async with session_scope() as db:
        answer = await db.get(LearnChatMessage, answer_id)
        if answer is None:
            return
        for name, value in values.items():
            setattr(answer, name, value)
        chat = await db.get(LearnChat, answer.chat_id)
        if chat is not None:
            chat.updated_at = utcnow()


async def write_answer(answer_id: uuid.UUID) -> None:
    job = await _job(answer_id)
    if job is None:
        return
    progress = _Progress()
    try:
        box = await _turns(answer_id, job, progress)
        text = "".join(progress.text).strip()
        if not text:
            raise ValueError("the model wrote no answer")
    except Exception as error:
        log.exception("learn_chat_answer_failed", answer=str(answer_id))
        await _finish(
            answer_id, status=MessageStatus.FAILED, error=str(error)[:2000], steps=progress.steps
        )
        await live.emit(answer_id, "failed", {"message": FAILED})
        return
    sources = [asdict(source) for source in box.sources]
    follow_ups = await _follow_ups(job, text)
    await _finish(
        answer_id,
        status=MessageStatus.DONE,
        text=text,
        sources=sources,
        steps=progress.steps,
        follow_ups=follow_ups,
    )
    await live.emit(answer_id, "sources", {"sources": sources})
    await live.emit(answer_id, "follow_ups", {"questions": follow_ups})
    await live.emit(answer_id, "done", {})
