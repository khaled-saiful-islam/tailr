"""Summaries: the gist of a post in three or four plain sentences. Written lazily, the
first time a post enters someone's edition, then shared.

One per (post, depth, language), on the system account. Written only from the post's
fetched text; a sentence with a number or link the text doesn't contain is left out.
"""

from __future__ import annotations

import asyncio
import uuid

from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert

from app.ai.client import get_ai
from app.core.db import session_scope
from app.core.errors import AppError
from app.core.logging import get_logger
from app.modules.kits.interview_checks import split_sentences
from app.modules.learn import audio, prompts
from app.modules.learn.ai_schemas import SummaryDraft
from app.modules.learn.budget import SharedBudgetExhaustedError, ensure_shared_budget
from app.modules.learn.checks import keep_supported
from app.modules.learn.models import LearnAudio, LearnPost, LearnSummary

log = get_logger(__name__)

SOURCE_CHARS = 6_000
SENTENCES = 4
FEWEST = 3  # a long summary loses sentences from the end, down to this many
MAX_WORDS = 100
CONCURRENCY = 4


def _words(sentences: list[str]) -> int:
    return sum(len(sentence.split()) for sentence in sentences)


def fit(text: str) -> str:
    """At most four sentences, counted as written. Past 100 words the last ones go, while
    more than three are left: the gist comes first, so what goes is the least of it."""
    sentences = split_sentences(text)[:SENTENCES]
    while len(sentences) > FEWEST and _words(sentences) > MAX_WORDS:
        sentences = sentences[:-1]
    return " ".join(sentences)


async def write(post: LearnPost, depth: str, language: str) -> str | None:
    source = max([post.text or "", post.excerpt or ""], key=len)[:SOURCE_CHARS]
    if not source:
        return None
    system = prompts.SUMMARY_SYSTEM.format(
        reader=prompts.reader_words(depth), language=prompts.language_name(language)
    )
    draft = await get_ai().structured(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": f"Title: {post.title}\n\n{source}"},
        ],
        SummaryDraft,
        purpose="learn.summary",
        user_id=None,
        temperature=0.2,
        max_tokens=800,
    )
    text = " ".join(s.strip() for s in draft.sentences if s.strip())
    checked, removed = keep_supported(text, f"{post.title}\n{source}", [post.url])
    if removed:
        log.info("learn_summary_trimmed", post=str(post.id), removed=removed)
    return fit(checked) or None


async def _try_write(
    post: LearnPost, depth: str, language: str, gate: asyncio.Semaphore
) -> str | None:
    async with gate:
        try:
            return await write(post, depth, language)
        except AppError as error:
            log.info("learn_summary_unavailable", post=str(post.id), error=error.code)
            return None


async def ensure_many(post_ids: list[uuid.UUID], depth: str, language: str) -> dict[uuid.UUID, str]:
    """The shared summaries for these posts, writing the missing ones now (a few at a time).

    Database reads and writes happen before and after the AI calls, never during them.
    A post whose summary can't be written simply shows without one.
    """
    if not post_ids:
        return {}
    async with session_scope() as db:
        rows = await db.execute(
            select(LearnSummary.post_id, LearnSummary.text).where(
                LearnSummary.post_id.in_(post_ids),
                LearnSummary.depth == depth,
                LearnSummary.language == language,
            )
        )
        found: dict[uuid.UUID, str] = {post_id: text for post_id, text in rows.all()}
        missing = [post_id for post_id in post_ids if post_id not in found]
        posts = list(
            (await db.execute(select(LearnPost).where(LearnPost.id.in_(missing)))).scalars()
        )
        for post in posts:
            db.expunge(post)
    if not posts:
        return found
    try:
        await ensure_shared_budget()
    except SharedBudgetExhaustedError:
        log.warning("learn_summary_budget_used", missing=len(posts))
        return found
    gate = asyncio.Semaphore(CONCURRENCY)
    texts = await asyncio.gather(*(_try_write(post, depth, language, gate) for post in posts))
    written = {post.id: text for post, text in zip(posts, texts, strict=True) if text}
    if written:
        async with session_scope() as db:
            await db.execute(
                insert(LearnSummary)
                .values(
                    [
                        {"post_id": post_id, "depth": depth, "language": language, "text": text}
                        for post_id, text in written.items()
                    ]
                )
                .on_conflict_do_nothing()
            )
    return found | written


async def rewrite_stored() -> tuple[int, int]:
    """Write every stored summary again, after the way summaries are written changes.

    Each new summary replaces the old one, and the post's read-aloud audio for it is dropped
    so it is made again from the new text. A summary that can't be written again keeps its
    old text. Returns (rewritten, kept). Raises `SharedBudgetExhaustedError` when today's
    shared AI budget is used up, before writing anything.
    """
    async with session_scope() as db:
        stored = (
            await db.execute(
                select(LearnSummary.post_id, LearnSummary.depth, LearnSummary.language)
            )
        ).all()
        found = await db.execute(
            select(LearnPost).where(LearnPost.id.in_({row.post_id for row in stored}))
        )
        posts = {post.id: post for post in found.scalars()}
        for post in posts.values():
            db.expunge(post)
    if not stored:
        return 0, 0
    await ensure_shared_budget()
    gate = asyncio.Semaphore(CONCURRENCY)
    texts = await asyncio.gather(
        *(_try_write(posts[row.post_id], row.depth, row.language, gate) for row in stored)
    )
    written = [(row, text) for row, text in zip(stored, texts, strict=True) if text]
    async with session_scope() as db:
        for row, text in written:
            await db.execute(
                update(LearnSummary)
                .where(
                    LearnSummary.post_id == row.post_id,
                    LearnSummary.depth == row.depth,
                    LearnSummary.language == row.language,
                )
                .values(text=text)
            )
            key = audio.post_key(row.post_id, row.depth, row.language)
            await db.execute(delete(LearnAudio).where(LearnAudio.key.startswith(f"{key}:")))
    log.info("learn_summaries_rewritten", rewritten=len(written), kept=len(stored) - len(written))
    return len(written), len(stored) - len(written)
