"""Rank the shared pool for one person. Pure and cheap: no AI per person.

A post's score (0 to about 1) mixes, by weight:
  profile similarity .25 · group match .25 · depth fit .15 · topics .15 ·
  job-ad skill demand .15 · freshness .10 · big-update score .05
minus a penalty when it is close to posts the person said "Not for me" to.

A post must be relevant at all (one of their groups, for everyone, one of their topics or a
skill their wanted jobs ask for) and clear the bar. At most 3 come from one source, so one
busy feed can't fill an edition.
"""

from __future__ import annotations

import math
import re
import uuid
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime

from app.modules.matching.signals import canonical

WEIGHTS = {
    "similarity": 0.25,
    "group": 0.25,
    "depth": 0.15,
    "topic": 0.15,
    "demand": 0.15,
    "fresh": 0.10,
    "big": 0.05,
}
BAR = 0.35
PER_SOURCE = 3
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


def _mentions(text: str, term: str) -> bool:
    term = term.casefold().strip()
    if len(term) < 3:
        return False
    return re.search(rf"(?<![\w]){re.escape(term)}(?![\w])", text) is not None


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
    if rank is None and not candidate.for_everyone and topic is None and skill is None:
        return None
    similarity = candidate.similarity
    parts = {
        "similarity": NEUTRAL_SIMILARITY
        if similarity is None
        else max(0.0, min(1.0, (similarity - 0.2) / 0.6)),
        "group": GROUP_WEIGHT[rank]
        if rank is not None
        else (EVERYONE_WEIGHT if candidate.for_everyone else 0.0),
        "depth": _depth_fit(candidate.depth, reader.depth),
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


def pick(
    candidates: list[Candidate], reader: Reader, now: datetime, *, limit: int, bar: float = BAR
) -> list[Scored]:
    """The best posts above the bar, at most `PER_SOURCE` from any one source."""
    scored = [s for c in candidates if (s := score(c, reader, now)) is not None and s.score >= bar]
    scored.sort(key=lambda s: (s.score, s.candidate.found_at), reverse=True)
    chosen: list[Scored] = []
    per_source: Counter[str] = Counter()
    for item in scored:
        if per_source[item.candidate.source_key] >= PER_SOURCE:
            continue
        per_source[item.candidate.source_key] += 1
        chosen.append(item)
        if len(chosen) >= limit:
            break
    return chosen
