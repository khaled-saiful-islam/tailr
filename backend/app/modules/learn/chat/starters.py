"""Four starter questions for a post's new chat, written once per post, depth and language
and shared by everyone with the same three. Until they're written, a new chat shows
`DEFAULT_STARTERS`. Written for the person who first opens the chat, on their allowance.
"""

from __future__ import annotations

import uuid

from pydantic import BaseModel, Field
from sqlalchemy.dialects.postgresql import insert

from app.ai.client import Message, get_ai
from app.core.db import session_scope
from app.modules.learn import prompts as learn_prompts
from app.modules.learn.chat import prompts
from app.modules.learn.chat.models import LearnChatStarters
from app.modules.learn.models import LearnPost

DEFAULT_STARTERS = (
    "What's actually new here?",
    "Explain this simply",
    "What could I do with this at work?",
    "What should I learn first?",
)
COUNT, MAX_CHARS = 4, 80


class Starters(BaseModel):
    questions: list[str] = Field(default_factory=list)


async def write_starters(post_id: uuid.UUID, depth: str, language: str, user_id: uuid.UUID) -> None:
    async with session_scope() as db:
        if await db.get(LearnChatStarters, (post_id, depth, language)) is not None:
            return
        post = await db.get(LearnPost, post_id)
        if post is None:
            return
        title, text = post.title, (post.text or post.excerpt or "")[:6000]
    messages: list[Message] = [
        {
            "role": "system",
            "content": prompts.STARTERS_SYSTEM.format(
                reader=learn_prompts.reader_words(depth),
                language=learn_prompts.language_name(language),
            ),
        },
        {"role": "user", "content": f"{title}\n\n{text}"},
    ]
    found = await get_ai().structured(
        messages, Starters, purpose="learn.chat.starters", user_id=user_id
    )
    questions = [q.strip()[:MAX_CHARS] for q in found.questions if q.strip()][:COUNT]
    if len(questions) < COUNT:
        return  # the defaults stay until a full set is written
    async with session_scope() as db:
        await db.execute(
            insert(LearnChatStarters)
            .values(post_id=post_id, depth=depth, language=language, questions=questions)
            .on_conflict_do_nothing()
        )
