"""Rank the shared pool for one person. Pure and cheap: no AI per person.

The heart of the AI world comes first; personal fit decides between posts of like weight.
A post's score (0 to about 1) mixes, by weight:
  AI heart .42 · coverage (other sites telling it) .08 · freshness .08 ·
  group match .14 · profile similarity .08 · topics .06 · job-ad skill demand .05 ·
  depth fit .05 · big-update score .04
minus a penalty when it is close to posts the person said "Not for me" to. A post assessed
before the heart existed counts as `NEUTRAL_HEART`.

A post must be relevant at all (one of their groups, for everyone, one of their topics, a
skill their wanted jobs ask for, or central to AI: heart `HEART_FOR_ALL`+ at a depth that
suits them) and clear the bar. For variety, at most 3 come from one source and one label
fills at most 40% of an edition, unless nothing else is left to show. Of posts telling one
story (`twins`, see `stories.py`), only the best is taken.
"""

from __future__ import annotations

import math
import uuid
from collections import Counter
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import datetime

from app.modules.matching.signals import canonical

WEIGHTS = {
    "heart": 0.42,
    "coverage": 0.08,
    "fresh": 0.08,
    "group": 0.14,
    "similarity": 0.08,
    "topic": 0.06,
    "demand": 0.05,
    "depth": 0.05,
    "big": 0.04,
}
BAR = 0.35
PER_SOURCE = 3
LABEL_SHARE = 0.4
LABEL_MIN = 2
NEUTRAL_HEART = 40
HEART_FOR_ALL = 70
COVERAGE_FULL = 3  # other sites telling the story for the full coverage boost
NEUTRAL_SIMILARITY = 0.4
NOT_FOR_ME_NEAR = 0.8
DEPTHS = ("new", "using", "building")
GROUP_WEIGHT = (1.0, 0.7)
EVERYONE_WEIGHT = 0.5
FRESH_DAYS = 3.0
DEMAND_FULL = 5


@dataclass(frozen=True)
class Candidate:
    post_id: uuid.UUID
    title: str
    text: str  # lower-cased title, topics and opening text, for topic and skill look-ups
    label: str
    source_key: str
    source_kind: str
    groups: tuple[str, ...]
    for_everyone: bool
    depth: str
    big_score: int
    topics: tuple[str, ...]
    found_at: datetime
    similarity: float | None = None
    not_for_me_similarity: float | None = None
    heart: int | None = None  # None: assessed before the heart existed
    coverage: int = 0  # how many other sites tell the same story


@dataclass(frozen=True)
class Reader:
    groups: tuple[str, ...]
    depth: str
    topics: tuple[str, ...]
    # Canonical skill → (how many of the jobs they want ask for it, its usual spelling).
    demand: dict[str, tuple[int, str]] = field(default_factory=dict)


@dataclass(frozen=True)
class Scored:
    candidate: Candidate
    score: float
    group_rank: int | None  # 0: the job they want, 1: their current field
    topic: str | None
    skill: str | None
    skill_jobs: int
    # Every reader topic and wanted skill the post is about, best first, so an edition can
    # give each post a reason of its own when the best one is already taken.
    topics_hit: tuple[str, ...] = ()
    skills_hit: tuple[tuple[str, int], ...] = ()


def _in_word(char: str) -> bool:
    return char.isalnum() or char == "_"


def _mentions(text: str, term: str) -> bool:
    """Whether the text has the term as a whole word. A plain search, not a pattern: every
    post is checked for every wanted skill, and past 512 patterns Python compiles each one
    again every time (20 seconds an edition with 607 skills, against 0.2)."""
    term = term.casefold().strip()
    if len(term) < 3:
        return False
    start = text.find(term)
    while start != -1:
        end = start + len(term)
        if not _in_word(text[start - 1 : start]) and not _in_word(text[end : end + 1]):
            return True
        start = text.find(term, start + 1)
    return False


def _group_rank(candidate: Candidate, reader: Reader) -> int | None:
    for index, key in enumerate(reader.groups):
        if key in candidate.groups:
            return index
    return None


def _topics(candidate: Candidate, reader: Reader) -> tuple[str, ...]:
    """The reader's topics this post is about, in the reader's order."""
    post_topics = {canonical(t) for t in candidate.topics}
    return tuple(
        topic
        for topic in reader.topics
        if canonical(topic) in post_topics or _mentions(candidate.text, topic)
    )


def _skills(candidate: Candidate, reader: Reader) -> tuple[tuple[str, int], ...]:
    """The wanted skills the post is about (one of its topics, or named in its title), most
    asked-for first. A passing mention in the text ("install it with Python") doesn't count."""
    post_topics = {canonical(t) for t in candidate.topics}
    title = candidate.title.casefold()
    hits = [
        (name, jobs)
        for key, (jobs, name) in reader.demand.items()
        if key in post_topics or _mentions(title, name)
    ]
    return tuple(sorted(hits, key=lambda hit: -hit[1]))


def _depth_fit(post: str, reader: str) -> float:
    if post not in DEPTHS or reader not in DEPTHS:
        return 0.5
    return {0: 1.0, 1: 0.5}.get(abs(DEPTHS.index(post) - DEPTHS.index(reader)), 0.0)


def score(candidate: Candidate, reader: Reader, now: datetime) -> Scored | None:
    """The post's score for this reader, or None when it isn't for them at all."""
    if candidate.source_kind == "arxiv" and reader.depth != "building":
        return None
    rank = _group_rank(candidate, reader)
    topics = _topics(candidate, reader)
    skills = _skills(candidate, reader)
    topic = topics[0] if topics else None
    skill, jobs = skills[0] if skills else (None, 0)
    heart = NEUTRAL_HEART if candidate.heart is None else max(0, min(100, candidate.heart))
    depth = _depth_fit(candidate.depth, reader.depth)
    central = heart >= HEART_FOR_ALL and depth >= 0.5
    if rank is None and not candidate.for_everyone and not (topic or skill or central):
        return None
    similarity = candidate.similarity
    parts = {
        "heart": heart / 100,
        "coverage": min(1.0, max(0, candidate.coverage) / COVERAGE_FULL),
        "similarity": NEUTRAL_SIMILARITY
        if similarity is None
        else max(0.0, min(1.0, (similarity - 0.2) / 0.6)),
        "group": GROUP_WEIGHT[rank]
        if rank is not None
        else (EVERYONE_WEIGHT if candidate.for_everyone else 0.0),
        "depth": depth,
        "topic": 1.0 if topic else 0.0,
        "demand": min(1.0, jobs / DEMAND_FULL),
        "fresh": math.exp(
            -max(0.0, (now - candidate.found_at).total_seconds()) / 86400 / FRESH_DAYS
        ),
        "big": max(0, min(100, candidate.big_score)) / 100,
    }
    total = sum(WEIGHTS[name] * value for name, value in parts.items())
    near = candidate.not_for_me_similarity
    if near is not None and near > NOT_FOR_ME_NEAR:
        total -= (near - NOT_FOR_ME_NEAR) * 3
    return Scored(candidate, round(total, 4), rank, topic, skill, jobs, topics, skills)


def _rank_key(item: Scored) -> tuple[float, datetime]:
    return item.score, item.candidate.found_at


def pick(
    candidates: list[Candidate],
    reader: Reader,
    now: datetime,
    *,
    limit: int,
    bar: float = BAR,
    twins: Mapping[uuid.UUID, frozenset[uuid.UUID]] | None = None,
) -> list[Scored]:
    """The best posts above the bar, best first: at most `PER_SOURCE` from any one source,
    one label at most `LABEL_SHARE` of the edition while other posts are left, and never
    two posts telling one story (`twins`: each post's twins among the candidates)."""
    scored = [s for c in candidates if (s := score(c, reader, now)) is not None and s.score >= bar]
    scored.sort(key=_rank_key, reverse=True)
    label_cap = max(LABEL_MIN, math.ceil(limit * LABEL_SHARE))
    chosen: list[Scored] = []
    held: list[Scored] = []  # over their label's share: used only to fill a thin day
    per_source: Counter[str] = Counter()
    per_label: Counter[str] = Counter()
    taken: set[uuid.UUID] = set()

    def told(item: Scored) -> bool:
        return not (twins or {}).get(item.candidate.post_id, frozenset()).isdisjoint(taken)

    def take(item: Scored) -> None:
        per_source[item.candidate.source_key] += 1
        per_label[item.candidate.label] += 1
        taken.add(item.candidate.post_id)
        chosen.append(item)

    for item in scored:
        if len(chosen) >= limit:
            break
        if per_source[item.candidate.source_key] >= PER_SOURCE or told(item):
            continue
        if per_label[item.candidate.label] >= label_cap:
            held.append(item)
            continue
        take(item)
    for item in held:
        if len(chosen) >= limit:
            break
        if per_source[item.candidate.source_key] < PER_SOURCE and not told(item):
            take(item)
    return sorted(chosen, key=_rank_key, reverse=True)
