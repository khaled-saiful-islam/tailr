"""Write a 5-min explainer of one post, then check it before anyone sees it.

Written only from the post's own text (all of it, up to `learn_text_max_chars`) and up to
two other sites' reports of the same story, which become cited sources. It says what the
post says (the gist, then the post in full), how it works, a worked example from the
reader's field, why it matters, key points and the terms a beginner may not know.

It is three to four minutes read aloud (`explainer_fit`). A short post's story gets more
reports, found by one web search (`more_reports`); if that's still short, the explainer
adds general background, checked like the rest except that general explanations are fine.

Then, as ADR 0003 does for kits: deterministic rules (`checks.py`), then an AI judge,
sentence by sentence. Whatever fails is left out; if too little is left, the draft is
written once more with what the check found, and then fails honestly instead of padding.
The example is an illustration, written and shown as one: its made-up details are fine,
claims about the real world in it are checked like any other.

Fresh writing counts against the allowance of the person who opened it; the result is
cached per (post, first group, depth, language) and free for everyone after.
"""

from __future__ import annotations

import asyncio
import re
import unicodedata
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from app.ai.client import get_ai
from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.db import session_scope
from app.core.errors import AppError, UnprocessableError
from app.core.logging import get_logger
from app.modules.kits.interview_checks import split_sentences
from app.modules.learn import explainer_fit as fit
from app.modules.learn import more_reports, prompts
from app.modules.learn.ai_schemas import ExplainerDraft, Verdict
from app.modules.learn.checks import keep_supported, problem
from app.modules.learn.models import LearnPiece, LearnPost, PieceStatus
from app.modules.learn.professions import label_for
from app.modules.learn.reader import get_reader
from app.modules.learn.schemas import ExampleOut, ExplainerContent, TermOut
from app.modules.learn.text import canonical_url, hostname

log = get_logger(__name__)

Stage = Callable[[str], Awaitable[None]]
MIN_POINTS, MAX_POINTS = 3, 6
MAX_TERMS = 5
MAX_DETAILS, MAX_BACKGROUND = 6, 3  # paragraphs
# A draft that fails the check is written again, with what the check found. On a long
# draft the judge now and then rejects sentences the sources do say, so it gets three tries.
WRITE_ATTEMPTS = 3
# Other sites' reports of the story: how many are read, and how much of each.
OTHER_SOURCES = 2
OTHER_SOURCE_CHARS = 4_000
MIN_OTHER_CHARS = 200
# Threads of comments, not reports: opinions, never a source of facts.
DISCUSSION_HOSTS = frozenset({"news.ycombinator.com"})
# A short story's reports found on the web: how many are read, and how many may be used.
MORE_READS, MORE_REPORTS = 5, 3
BACKGROUND_TAG = "(background)"
EXAMPLE_PARTS = ("situation", "before", "after")
TERM_JOINER = ": "
_DASHES = re.compile("[\u2010-\u2015\u2212]")
GENERIC_FAILURE = "Something went wrong while writing this. Please try again."


class PieceUncheckedError(UnprocessableError):
    code = "piece_unchecked"

    def __init__(self) -> None:
        super().__init__(
            "We couldn't write an explainer we could check against its sources, so we left "
            "it out rather than guess. The summary and the original post are still there."
        )


@dataclass(frozen=True)
class Source:
    number: int
    name: str
    url: str
    text: str


@dataclass
class Report:
    removed: list[str]

    def note(self, what: str, why: str) -> None:
        self.removed.append(f"{what}: {why}"[:300])


@dataclass(frozen=True)
class Written:
    title: str
    content: dict[str, Any]
    sources: list[Source]
    report: Report
    words: int = 0


# ── what it's written from ───────────────────────────────────────────────────


def post_text(post: LearnPost) -> str:
    """The post's own text, all of it up to the limit (or its excerpt, if that's longer)."""
    limit = get_settings().learn_text_max_chars
    return max([post.text or "", post.excerpt or ""], key=len)[:limit]


def other_links(post: LearnPost) -> list[dict[str, str]]:
    """Other sites' reports of the story worth reading: web pages, not discussion threads."""
    links = []
    for item in post.other_sources or []:
        url = item.get("url", "")
        host = hostname(url)
        if url.startswith(("https://", "http://")) and host and host not in DISCUSSION_HOSTS:
            links.append({"name": item.get("name") or host, "url": url})
    return links


async def _other_text(url: str) -> str:
    """The report's text, or nothing when it can't be read or is too thin to use."""
    try:
        article = await get_reader().read(url)
    except Exception:  # an extra report is optional: the post alone is enough
        log.exception("learn_other_source_failed", host=hostname(url))
        return ""
    text = article.text if article else ""
    return text[:OTHER_SOURCE_CHARS] if len(text) >= MIN_OTHER_CHARS else ""


async def _readable(links: list[dict[str, str]], wanted: int) -> list[tuple[dict[str, str], str]]:
    """The first `wanted` of the links whose pages could be read, with their text."""
    texts = await asyncio.gather(*(_other_text(link["url"]) for link in links))
    return [(link, text) for link, text in zip(links, texts, strict=True) if text][:wanted]


async def _more(post: LearnPost, sources: list[Source]) -> list[Source]:
    """For a short story: more reports of it from the web, after the ones it has."""
    used = {canonical_url(source.url) for source in sources}
    found_links = await more_reports.links(post)
    links = [link for link in found_links if canonical_url(link["url"]) not in used]
    read = await _readable(links[:MORE_READS], MORE_READS)
    found = [(link, text) for link, text in read if more_reports.readable(text)][:MORE_REPORTS]
    start = len(sources) + 1
    return [
        Source(start + i, link["name"], link["url"], text) for i, (link, text) in enumerate(found)
    ]


async def read_sources(post: LearnPost) -> list[Source]:
    """The post as [1], then up to two other reports that could be read, in their order;
    for a short story, then up to three more found on the web."""
    sources = [Source(1, post.source_name, post.url, post_text(post))]
    links = other_links(post)[: OTHER_SOURCES + 1]  # one spare, for a page that won't read
    for link, text in await _readable(links, OTHER_SOURCES):
        sources.append(Source(len(sources) + 1, link["name"], link["url"], text))
    if fit.thin(sources):
        sources += await _more(post, sources)
    return sources


def _block(sources: list[Source]) -> str:
    return "\n\n".join(f"[{s.number}] {s.name} ({s.url})\n{s.text}" for s in sources)


def _all_text(sources: list[Source]) -> str:
    return "\n".join(f"{s.name} {s.url}\n{s.text}" for s in sources)


# ── the judge ────────────────────────────────────────────────────────────────


def judge_text(text: str) -> str:
    """One kind of hyphen and space, so the judge doesn't flag look-alike characters."""
    return _DASHES.sub("-", unicodedata.normalize("NFKC", text))


async def judge(sources: list[Source], items: list[str], user_id: uuid.UUID) -> dict[int, str]:
    """Items the AI judge finds to be unsupported claims, by index, with its reason (none
    when the judge is unavailable). Made-up details of the example are not claims."""
    if not items:
        return {}
    # Numbered from 1, as people (and models) count; 0-based lists drew off-by-one verdicts.
    numbered = "\n\n".join(
        f"{index}. {judge_text(item)}" for index, item in enumerate(items, start=1)
    )
    try:
        verdict = await get_ai().structured(
            [
                {"role": "system", "content": prompts.JUDGE_SYSTEM},
                {
                    "role": "user",
                    "content": f"Sources:\n{judge_text(_block(sources))}\n\nItems:\n{numbered}",
                },
            ],
            Verdict,
            purpose="learn.judge",
            user_id=user_id,
            temperature=0.0,
            max_tokens=1500,
        )
    except AppError as error:
        log.info("learn_judge_unavailable", error=error.code)
        return {}  # the deterministic rules still applied
    return {
        item.index - 1: item.reason
        for item in verdict.unsupported
        if 1 <= item.index <= len(items) and item.about == "subject"
    }


# ── writing ──────────────────────────────────────────────────────────────────


def _revise_note(feedback: list[str]) -> str:
    """What the check found in the last draft, for the one rewrite."""
    if not feedback:
        return ""
    lines = "\n".join(f"- {line}" for line in feedback[:12])
    return (
        "\n\nFix these from your last draft. Leave out anything the sources don't support, "
        f"or say only what the sources do say:\n{lines}"
    )


def _system(piece: LearnPiece, *, thin: bool) -> str:
    return prompts.EXPLAINER_SYSTEM.format(
        reader=prompts.reader_words(piece.depth),
        field=label_for(piece.group_key),
        language=prompts.language_name(piece.language),
        background=prompts.BACKGROUND_THIN if thin else prompts.BACKGROUND_NONE,
    )


async def _draft(
    piece: LearnPiece,
    post: LearnPost,
    sources: list[Source],
    user_id: uuid.UUID,
    feedback: list[str],
    *,
    thin: bool,
) -> ExplainerDraft:
    return await get_ai().structured(
        [
            {"role": "system", "content": _system(piece, thin=thin)},
            {
                "role": "user",
                "content": f"Post: {post.title}\n\n{_block(sources)}{_revise_note(feedback)}",
            },
        ],
        ExplainerDraft,
        purpose="learn.explainer",
        user_id=user_id,
        temperature=0.3,
        max_tokens=5000,
    )


# ── checking ─────────────────────────────────────────────────────────────────


class _Rules:
    """The deterministic rules, applied to one draft against its sources."""

    def __init__(self, sources: list[Source], report: Report) -> None:
        self.evidence = _all_text(sources)
        self.urls = [s.url for s in sources]
        self.report = report

    def sentences(self, what: str, text: str) -> list[str]:
        """The sentences of the text that pass, each one item for the judge."""
        kept, cut = keep_supported(text, self.evidence, self.urls)
        if cut:
            self.report.note(what, f"{cut} sentence(s) used a number or link not in the sources")
        return split_sentences(kept) if kept else []

    def points(self, points: list[str]) -> list[str]:
        kept = []
        for point in (p.strip() for p in points[:MAX_POINTS]):
            issue = problem(point, self.evidence, self.urls)
            if issue:
                self.report.note(point[:80], issue)
            elif point:
                kept.append(point)
        return kept

    def terms(self, draft: ExplainerDraft) -> list[str]:
        """ "term: meaning" for each term the post uses whose meaning passes the rules."""
        known = self.evidence.casefold()
        kept = []
        for item in draft.terms[:MAX_TERMS]:
            term, meaning = " ".join(item.term.split()), " ".join(item.meaning.split())
            if not term or not meaning or term.casefold() not in known:
                self.report.note(term[:80] or "a term", "isn't in the sources")
                continue
            line = f"{term}{TERM_JOINER}{meaning}"
            issue = problem(line, self.evidence, self.urls)
            if issue:
                self.report.note(term[:80], issue)
            else:
                kept.append(line)
        return kept


def _paragraphs(part: str, paragraphs: list[str], rules: _Rules) -> dict[str, list[str]]:
    """Each paragraph's sentences, named by its place: "details.0", "details.1"."""
    return {f"{part}.{i}": rules.sentences(part, text) for i, text in enumerate(paragraphs)}


def _sections(draft: ExplainerDraft, rules: _Rules, *, thin: bool) -> dict[str, list[str]]:
    """Each part of the draft as the items the judge sees, in the order they're read."""
    example = draft.example
    background = draft.background[:MAX_BACKGROUND] if thin else []
    return {
        "gist": rules.sentences("gist", draft.gist),
        **_paragraphs(fit.DETAILS, draft.details[:MAX_DETAILS], rules),
        "how_it_works": rules.sentences("how it works", draft.how_it_works),
        **_paragraphs(fit.BACKGROUND, background, rules),
        "situation": rules.sentences("example", example.situation),
        "before": rules.sentences("example", example.before),
        "after": rules.sentences("example", example.after),
        "why_it_matters": rules.sentences("why it matters", draft.why_it_matters),
        "key_points": rules.points(draft.key_points),
        "terms": rules.terms(draft),
    }


def _unflagged(sections: dict[str, list[str]], flagged: dict[int, str]) -> dict[str, list[str]]:
    """Each section without the items the judge flagged; indexes run across all sections."""
    kept: dict[str, list[str]] = {}
    start = 0
    for name, items in sections.items():
        kept[name] = [item for i, item in enumerate(items, start=start) if i not in flagged]
        start += len(items)
    return kept


def _feedback(items: list[str], flagged: dict[int, str]) -> list[str]:
    return [f'"{items[i][:160]}": {reason}' for i, reason in sorted(flagged.items())]


def _shortfalls(kept: dict[str, list[str]]) -> list[str]:
    """What the checked explainer is missing, in words the writer can act on."""
    names = {"gist": "gist", "how_it_works": "how it works", "why_it_matters": "why it matters"}
    missing = [
        f"The {name} didn't pass the check; say only what the sources say."
        for key, name in names.items()
        if not kept[key]
    ]
    missing += [
        f"The example needs its {part}; write it using only what the sources say it can do."
        for part in EXAMPLE_PARTS
        if not kept[part]
    ]
    points = len(kept["key_points"])
    if points < MIN_POINTS:
        missing.append(
            f"Only {points} key point(s) passed the check; write at least {MIN_POINTS} key "
            "points, each one fact from the post."
        )
    return missing


def _content(kept: dict[str, list[str]], piece: LearnPiece) -> ExplainerContent:
    def joined(key: str) -> str:
        return " ".join(kept[key])

    terms = [line.split(TERM_JOINER, 1) for line in kept["terms"]]
    return ExplainerContent(
        gist=joined("gist"),
        details=fit.paragraphs(kept, fit.DETAILS),
        how_it_works=joined("how_it_works"),
        background=fit.paragraphs(kept, fit.BACKGROUND),
        example=ExampleOut(
            field=label_for(piece.group_key),
            situation=joined("situation"),
            before=joined("before"),
            after=joined("after"),
        ),
        why_it_matters=joined("why_it_matters"),
        key_points=kept["key_points"],
        terms=[TermOut(term=term, meaning=meaning) for term, meaning in terms],
    )


def _title(title: str, post: LearnPost, evidence: str) -> str:
    title = " ".join(title.split())[:300]
    if not title or problem(title, evidence, [post.url]) is not None:
        return post.title
    return title


async def _checked(
    draft: ExplainerDraft,
    piece: LearnPiece,
    post: LearnPost,
    sources: list[Source],
    user_id: uuid.UUID,
    *,
    thin: bool,
) -> tuple[Written | None, list[str]]:
    """The explainer as it may be shown, or None and what to fix."""
    report = Report(removed=[])
    rules = _Rules(sources, report)
    sections = _sections(draft, rules, thin=thin)
    # Judged sentence by sentence: one loose phrase loses its sentence, not the explainer.
    items = [item for section in sections.values() for item in section]
    judged = [
        f"{BACKGROUND_TAG} {item}" if name.startswith(fit.BACKGROUND) else item
        for name, section in sections.items()
        for item in section
    ]
    flagged = await judge(sources, judged, user_id)
    if flagged:
        report.note("explainer", f"{len(flagged)} item(s) the judge couldn't find in the source")
    kept = _unflagged(sections, flagged)
    short = _shortfalls(kept)
    if short:
        return None, [*report.removed, *_feedback(items, flagged), *short]
    fitted = fit.trim(kept)
    content = _content(fitted, piece)
    title = _title(draft.title, post, rules.evidence)
    return Written(title, content.model_dump(), sources, report, fit.words(fitted)), []


async def write_explainer(
    piece: LearnPiece, post: LearnPost, user_id: uuid.UUID, stage: Stage
) -> Written:
    await stage("Reading the post")
    sources = await read_sources(post)
    thin = fit.thin(sources)
    feedback: list[str] = []
    best: Written | None = None
    for attempt in range(WRITE_ATTEMPTS):
        await stage("Writing your explainer" if attempt == 0 else "Fixing what the check found")
        draft = await _draft(piece, post, sources, user_id, feedback, thin=thin)
        await stage("Checking it against the sources")
        written, feedback = await _checked(draft, piece, post, sources, user_id, thin=thin)
        if written is None:
            log.info(
                "learn_explainer_unchecked",
                post=str(post.id),
                attempt=attempt + 1,
                problems=len(feedback),
                first=feedback[:4],
            )
            continue
        if best is not None or written.words >= fit.MIN_WORDS:
            # Length alone gets one rewrite; the longer of the two is kept.
            return max(written, best or written, key=lambda each: each.words)
        best, feedback = written, [fit.too_short(written.words)]
    if best is not None:
        return best
    raise PieceUncheckedError()


# ── storing ──────────────────────────────────────────────────────────────────


async def _finish(piece_id: uuid.UUID, **changes: Any) -> bool:
    """Store the outcome; False (and a log line) when the piece is gone meanwhile."""
    async with session_scope() as db:
        piece = await db.get(LearnPiece, piece_id)
        if piece is None:
            log.warning("learn_piece_gone", piece=str(piece_id))
            return False
        for key, value in changes.items():
            setattr(piece, key, value)
    return True


async def write(piece_id: uuid.UUID, user_id: uuid.UUID, stage: Stage) -> None:
    """Write the explainer; it ends ready or failed, never stuck at writing. A piece deleted
    before or while it is written (a migration clearing stored explainers, its post leaving)
    is logged and left alone."""
    async with session_scope() as db:
        piece = await db.get(LearnPiece, piece_id)
        post = await db.get(LearnPost, piece.post_id) if piece else None
        if piece is None or post is None:
            log.info("learn_piece_missing", piece=str(piece_id))
            return
        if piece.status != PieceStatus.WRITING:
            return
        db.expunge(piece)
        db.expunge(post)
    try:
        written = await write_explainer(piece, post, user_id, stage)
    except Exception as error:
        message = error.message if isinstance(error, AppError) else GENERIC_FAILURE
        await _finish(piece_id, status=PieceStatus.FAILED, error=message)
        raise
    await _finish(
        piece_id,
        status=PieceStatus.READY,
        error=None,
        title=written.title,
        content=written.content,
        sources=[{"name": s.name, "url": s.url} for s in written.sources],
        checks={"removed": written.report.removed},
        checked_on=utcnow().date(),
    )
