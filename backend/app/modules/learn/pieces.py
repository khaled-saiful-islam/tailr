"""Write a 5-min explainer or a 30-min lab, then check it before anyone sees it.

Written only from the post's fetched text (and, for labs, fetched official docs, which
become cited sources). Then, as ADR 0003 does for kits: deterministic rules
(`checks.py`), then an AI judge. Whatever fails is left out; if too little is left to be
useful, the piece fails honestly instead of padding. Examples from the reader's field are
illustrations, written and shown as examples.

Fresh writing counts against the allowance of the person who opened it; the result is
cached per (post, kind, first group, depth, language) and free for everyone after.
"""

from __future__ import annotations

import re
import unicodedata
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from app.ai.client import get_ai
from app.core.clock import utcnow
from app.core.db import session_scope
from app.core.errors import AppError, UnprocessableError
from app.core.logging import get_logger
from app.modules.kits.interview_checks import split_sentences
from app.modules.learn import prompts
from app.modules.learn.ai_schemas import ExplainerDraft, LabDraft, StepDraft, ToolDraft, Verdict
from app.modules.learn.checks import keep_supported, problem
from app.modules.learn.docs import find_docs
from app.modules.learn.models import LearnPiece, LearnPost, PieceStatus
from app.modules.learn.professions import label_for
from app.modules.learn.schemas import (
    ExampleOut,
    ExplainerContent,
    LabContent,
    StepOut,
    ToolOut,
)

log = get_logger(__name__)

Stage = Callable[[str], Awaitable[None]]
SOURCE_CHARS = 6_000
MIN_POINTS, MAX_POINTS = 3, 5
MIN_STEPS, MAX_STEPS = 3, 6
# A draft that fails the check is written once more, with what the check found.
WRITE_ATTEMPTS = 2
MIN_CHECKS, MAX_CHECKS = 3, 5
# Tools anyone may already have; a lab can name them without a source.
EVERYDAY_TOOLS = frozenset(
    {
        "python",
        "text editor",
        "code editor",
        "terminal",
        "command line",
        "web browser",
        "browser",
        "jupyter",
        "jupyter notebook",
        "vs code",
        "visual studio code",
        "git",
        "excel",
        "microsoft excel",
        "google sheets",
        "spreadsheet",
        "google docs",
        "microsoft word",
        "ai assistant",
        "chatgpt",
        "claude",
        "gemini",
        "microsoft copilot",
        "copilot",
        "email",
    }
)
_ARTICLE = re.compile(r"^(?:a|an|the|your)\s+")
_ASIDE = re.compile(r"\([^)]*\)")  # "(e.g., VS Code)"
_VERSION_TAIL = re.compile(r"\s+v?\d[\w.+]*$")  # "Python 3.x", "Python 3.8+"
_ALTERNATIVES = re.compile(r"\s+or\s+|\s*/\s*")  # "A terminal or command line"
_GENERIC_TAIL = re.compile(r"\s+(?:application|app|program|software|of your choice)$")
_DASHES = re.compile("[\u2010-\u2015\u2212]")
_STEP_NUMBER = re.compile(r"^\s*(?:step\s+)?\d+\s*[.:)]\s*", re.I)  # "1. ", "Step 2: "
GENERIC_FAILURE = "Something went wrong while writing this. Please try again."


class PieceUncheckedError(UnprocessableError):
    code = "piece_unchecked"

    def __init__(self, kind: str) -> None:
        name = "an explainer" if kind == "explainer" else "a lab"
        super().__init__(
            f"We couldn't write {name} we could check against its sources, so we left it "
            "out rather than guess. The summary and the original post are still there."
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


def _block(sources: list[Source]) -> str:
    return "\n\n".join(f"[{s.number}] {s.name} ({s.url})\n{s.text}" for s in sources)


def _all_text(sources: list[Source]) -> str:
    return "\n".join(f"{s.name} {s.url}\n{s.text}" for s in sources)


async def judge(sources: list[Source], items: list[str], user_id: uuid.UUID) -> dict[int, str]:
    """Items the AI judge finds unsupported, by index, with its reason (none when the judge
    is unavailable)."""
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


def judge_text(text: str) -> str:
    """One kind of hyphen and space, so the judge doesn't flag look-alike characters."""
    return _DASHES.sub("-", unicodedata.normalize("NFKC", text))


def step_title(title: str) -> str:
    """The title without a number of its own: the page numbers the steps."""
    return _STEP_NUMBER.sub("", " ".join(title.split()))


def is_everyday(tool: str) -> bool:
    """A tool anyone may have, however it's written: "Python 3.x", "A spreadsheet
    application", "An AI assistant (e.g., Claude)"."""
    name = " ".join(_ASIDE.sub(" ", tool.casefold()).split()).strip(" .")
    names = _ALTERNATIVES.split(name)
    return all(
        _GENERIC_TAIL.sub("", _VERSION_TAIL.sub("", _ARTICLE.sub("", part))) in EVERYDAY_TOOLS
        for part in names
    )


def _feedback(items: list[str], flagged: dict[int, str]) -> list[str]:
    return [f'"{items[i][:160]}": {reason}' for i, reason in sorted(flagged.items())]


def _revise_note(feedback: list[str]) -> str:
    """What the check found in the last draft, for the one rewrite."""
    if not feedback:
        return ""
    lines = "\n".join(f"- {line}" for line in feedback[:12])
    return (
        "\n\nYour last draft had parts the sources don't support. Leave them out, or say "
        f"only what the sources do say:\n{lines}"
    )


def _unflagged(sections: list[list[str]], flagged: dict[int, str]) -> list[list[str]]:
    """Each section without the items the judge flagged; indexes run across all sections."""
    kept: list[list[str]] = []
    start = 0
    for section in sections:
        kept.append([item for i, item in enumerate(section, start=start) if i not in flagged])
        start += len(section)
    return kept


def _sentences(text: str) -> list[str]:
    return split_sentences(text) if text else []


def _system(template: str, piece: LearnPiece, **extra: str) -> str:
    return template.format(
        reader=prompts.reader_words(piece.depth),
        field=label_for(piece.group_key),
        language=prompts.language_name(piece.language),
        **extra,
    )


async def _explainer_draft(
    piece: LearnPiece,
    post: LearnPost,
    sources: list[Source],
    user_id: uuid.UUID,
    feedback: list[str],
) -> ExplainerDraft:
    return await get_ai().structured(
        [
            {"role": "system", "content": _system(prompts.EXPLAINER_SYSTEM, piece)},
            {
                "role": "user",
                "content": f"Post: {post.title}\n\n{_block(sources)}{_revise_note(feedback)}",
            },
        ],
        ExplainerDraft,
        purpose="learn.explainer",
        user_id=user_id,
        temperature=0.3,
        max_tokens=1200,
    )


async def _checked_explainer(
    draft: ExplainerDraft,
    piece: LearnPiece,
    post: LearnPost,
    sources: list[Source],
    user_id: uuid.UUID,
) -> tuple[Written | None, list[str]]:
    """The explainer as it may be shown, or None and what to fix."""
    report = Report(removed=[])
    evidence, urls = _all_text(sources), [s.url for s in sources]
    what, cut_what = keep_supported(draft.what_it_is, evidence, urls)
    why, cut_why = keep_supported(draft.why_it_matters, evidence, urls)
    example, _ = keep_supported(draft.example, evidence, urls)
    if cut_what or cut_why:
        report.note("explainer", f"{cut_what + cut_why} sentence(s) not in the source")
    points = []
    for point in draft.key_points[:MAX_POINTS]:
        issue = problem(point, evidence, urls)
        if issue:
            report.note(point[:80], issue)
        else:
            points.append(point.strip())
    # Judged sentence by sentence: one loose phrase loses its sentence, not the explainer.
    sections = [_sentences(what), _sentences(why), points]
    items = [item for section in sections for item in section]
    flagged = await judge(sources, items, user_id)
    what_kept, why_kept, points = _unflagged(sections, flagged)
    if flagged:
        report.note("explainer", f"{len(flagged)} item(s) the judge couldn't find in the source")
    what, why = " ".join(what_kept), " ".join(why_kept)
    if not what or not why or len(points) < MIN_POINTS:
        return None, [*report.removed, *_feedback(items, flagged)]
    field = label_for(piece.group_key)
    content = ExplainerContent(
        what_it_is=what,
        why_it_matters=why,
        example=ExampleOut(
            field=field,
            text=example
            or f"For example, someone in {field.lower()} could try it on one small "
            "task from their own week and compare the result with how they do it now.",
        ),
        key_points=points,
    )
    title = _title(draft.title, post, evidence)
    return Written(title, content.model_dump(), sources, report), []


async def write_explainer(
    piece: LearnPiece, post: LearnPost, user_id: uuid.UUID, stage: Stage
) -> Written:
    await stage("Reading the post")
    sources = [Source(1, post.source_name, post.url, _post_text(post))]
    feedback: list[str] = []
    for attempt in range(WRITE_ATTEMPTS):
        await stage("Writing your explainer" if attempt == 0 else "Fixing what the check found")
        draft = await _explainer_draft(piece, post, sources, user_id, feedback)
        await stage("Checking it against the source")
        written, feedback = await _checked_explainer(draft, piece, post, sources, user_id)
        if written:
            return written
    raise PieceUncheckedError("explainer")


def _cited(item: StepDraft | ToolDraft, sources: list[Source]) -> list[Source]:
    return [s for s in sources if s.number in set(item.sources)]


def _check_steps(steps: list[StepDraft], sources: list[Source], report: Report) -> list[StepDraft]:
    kept = []
    for step in steps:
        # A step that cites nothing is checked against every source, not dropped unread.
        cited = _cited(step, sources) or sources
        evidence, urls = _all_text(cited), [s.url for s in cited]
        issue = problem(f"{step.title}. {step.detail}", evidence, urls) or (
            problem(step.code, evidence, urls, prose=False) if step.code else None
        )
        if issue:
            report.note(step.title, issue)
            continue
        kept.append(step)
    return kept


def _check_tools(tools: list[ToolDraft], sources: list[Source], report: Report) -> list[ToolDraft]:
    everything = _all_text(sources).casefold()
    kept = []
    for tool in tools:
        if is_everyday(tool.tool) or _cited(tool, sources) or tool.tool.casefold() in everything:
            kept.append(tool)
        else:
            report.note(tool.tool, "isn't in the sources")
    return kept


async def _lab_draft(
    piece: LearnPiece,
    post: LearnPost,
    sources: list[Source],
    user_id: uuid.UUID,
    feedback: list[str],
) -> LabDraft:
    code_rule = (
        "include commands or code to run on their own machine"
        if piece.depth == "building"
        else "no code: click-by-click steps in a tool the sources name"
    )
    return await get_ai().structured(
        [
            {"role": "system", "content": _system(prompts.LAB_SYSTEM, piece, code_rule=code_rule)},
            {
                "role": "user",
                "content": f"Post: {post.title}\n\n{_block(sources)}{_revise_note(feedback)}",
            },
        ],
        LabDraft,
        purpose="learn.lab",
        user_id=user_id,
        temperature=0.3,
        max_tokens=2500,
    )


async def _checked_lab(
    draft: LabDraft, post: LearnPost, sources: list[Source], user_id: uuid.UUID
) -> tuple[Written | None, list[str]]:
    """The lab as it may be shown, or None and what to fix."""
    report = Report(removed=[])
    evidence, urls = _all_text(sources), [s.url for s in sources]
    steps = _check_steps(draft.steps[:MAX_STEPS], sources, report)
    tools = _check_tools(draft.you_need, sources, report)
    checks = [c.strip() for c in draft.check[:MAX_CHECKS] if problem(c, evidence, urls) is None]
    goal, _ = keep_supported(draft.goal, evidence, urls)
    interview, _ = keep_supported(draft.interview, evidence, urls)
    # Everyday tools aren't claims about the post; nor is a tool's cost label (the writer's
    # call), so neither is judged.
    judged_tools = [t for t in tools if not is_everyday(t.tool)]
    items = [f"{s.title}. {s.detail}\n{s.code or ''}".strip() for s in steps]
    items += [f"Tool: {t.tool}. {t.note or ''}".strip() for t in judged_tools]
    flagged = await judge(sources, items, user_id)
    offset = len(steps)
    steps = [s for index, s in enumerate(steps) if index not in flagged]
    dropped = {id(t) for i, t in enumerate(judged_tools, start=offset) if i in flagged}
    tools = [t for t in tools if id(t) not in dropped]
    short = _shortfalls(len(steps), len(checks), bool(tools), bool(goal))
    if short:
        return None, [*report.removed, *_feedback(items, flagged), *short]
    content = LabContent(
        goal=goal,
        you_need=[ToolOut(tool=t.tool.strip(), cost=t.cost, note=t.note) for t in tools],
        steps=[
            StepOut(title=step_title(s.title), detail=s.detail.strip(), code=s.code) for s in steps
        ],
        check=checks,
        interview=interview
        or "Say what you set up, what you tried it on, and what you would do differently.",
    )
    title = _title(draft.title, post, evidence)
    return Written(title, content.model_dump(), sources, report), []


def _shortfalls(steps: int, checks: int, tools: bool, goal: bool) -> list[str]:
    """What the checked lab is missing, in words the writer can act on."""
    missing = []
    if steps < MIN_STEPS:
        missing.append(
            f"Only {steps} step(s) could be checked; the lab needs at least {MIN_STEPS}."
        )
    if checks < MIN_CHECKS:
        missing.append(f"Only {checks} result check(s) passed; it needs at least {MIN_CHECKS}.")
    if not tools:
        missing.append("No tool could be checked; name the tools the sources show.")
    if not goal:
        missing.append("The goal didn't pass the check.")
    return missing


async def write_lab(
    piece: LearnPiece, post: LearnPost, user_id: uuid.UUID, stage: Stage
) -> Written:
    await stage("Reading the post and the official docs")
    docs = await find_docs(post)
    sources = [Source(1, post.source_name, post.url, _post_text(post))]
    sources += [Source(i, d.name, d.url, d.text) for i, d in enumerate(docs, start=2)]
    feedback: list[str] = []
    for attempt in range(WRITE_ATTEMPTS):
        await stage("Writing your lab" if attempt == 0 else "Fixing what the check found")
        draft = await _lab_draft(piece, post, sources, user_id, feedback)
        await stage("Checking every step against the sources")
        written, feedback = await _checked_lab(draft, post, sources, user_id)
        if written:
            return written
    raise PieceUncheckedError("lab")


def _title(title: str, post: LearnPost, evidence: str) -> str:
    title = " ".join(title.split())[:300]
    if not title or problem(title, evidence, [post.url]) is not None:
        return post.title
    return title


def _post_text(post: LearnPost) -> str:
    return max([post.text or "", post.excerpt or ""], key=len)[:SOURCE_CHARS]


async def _finish(piece_id: uuid.UUID, **changes: Any) -> None:
    async with session_scope() as db:
        piece = await db.get(LearnPiece, piece_id)
        if piece is not None:
            for key, value in changes.items():
                setattr(piece, key, value)


async def write(piece_id: uuid.UUID, user_id: uuid.UUID, stage: Stage) -> None:
    """Write the piece; it ends ready or failed, never stuck at writing."""
    async with session_scope() as db:
        piece = await db.get(LearnPiece, piece_id)
        post = await db.get(LearnPost, piece.post_id) if piece else None
        if piece is None or post is None or piece.status != PieceStatus.WRITING:
            return
        db.expunge(piece)
        db.expunge(post)
    writer = write_explainer if piece.kind == "explainer" else write_lab
    try:
        written = await writer(piece, post, user_id, stage)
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
