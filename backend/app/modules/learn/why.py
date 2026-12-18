"""The plain lines that say why a post is there and who an edition was picked for."""

from __future__ import annotations

from collections import Counter
from collections.abc import Sequence

from app.modules.learn.professions import label_for
from app.modules.learn.ranking import Scored
from app.modules.matching.signals import canonical

MIN_DEMAND = 2
DEPTH_PHRASES = {
    "new": "is new to AI",
    "using": "uses AI at work",
    "building": "builds with AI",
}
_AN_ACRONYM = set("AEFHILMNORSX")


def _in_sentence(label: str) -> str:
    """'Nursing' → 'nursing', but 'HR and recruitment' keeps its capitals."""
    if len(label) > 1 and label[1].islower():
        return label[0].lower() + label[1:]
    return label


def _unused(names: Sequence[str], used: frozenset[str]) -> str | None:
    return next((name for name in names if canonical(name) not in used), None)


def _reason(item: Scored, groups: tuple[str, ...], used: frozenset[str]) -> tuple[str, str | None]:
    """The line, and what it gave as the reason: a skill or topic, or a field as "group:<key>"
    (None when nothing specific)."""
    skills = item.skills_hit or (((item.skill, item.skill_jobs),) if item.skill else ())
    topics = item.topics_hit or ((item.topic,) if item.topic else ())
    wanted = _unused([name for name, jobs in skills if jobs >= MIN_DEMAND], used)
    if wanted:
        jobs = dict(skills)[wanted]
        return f"{jobs} of the jobs you want ask for {wanted}", canonical(wanted)
    topic = _unused(topics, used)
    if topic:
        return f"Because you follow {topic}", canonical(topic)
    if item.group_rank is not None:
        key = groups[item.group_rank]
        line = f"Picked for people in {_in_sentence(label_for(key))}"
        # Said once per edition: the page already says who it was picked for.
        return ("" if f"group:{key}" in used else line), f"group:{key}"
    skill = _unused([name for name, _ in skills], used)
    if skill:
        return f"A job you want asks for {skill}", canonical(skill)
    return "Useful in almost any job", None


def why_lines(items: Sequence[Scored], groups: tuple[str, ...]) -> list[str]:
    """One line per post, in edition order. A skill or topic already given as the reason for
    a post above isn't repeated, and a field is named once; a post with nothing else specific
    gets an empty line, and the page shows none."""
    used: set[str] = set()
    lines: list[str] = []
    for item in items:
        line, reason = _reason(item, groups, frozenset(used))
        if reason:
            used.add(reason)
        lines.append(line)
    return lines


def why_line(item: Scored, groups: tuple[str, ...]) -> str:
    """Job-ad demand first ("7 of the jobs you want ask for X"), then a topic, then a group."""
    return _reason(item, groups, frozenset())[0]


def article(phrase: str) -> str:
    word = phrase.split()[0] if phrase.split() else ""
    if word.isupper() and len(word) > 1:
        return "an" if word[0] in _AN_ACRONYM else "a"
    if word[:2].casefold() in {"un", "us", "ut", "eu"} and word[:3].casefold() != "und":
        return "a"
    return "an" if word and word[0].casefold() in "aeiou" else "a"


def picked_for(title: str | None, groups: list[str], depth: str) -> str:
    """'a Staff Nurse who uses AI at work'."""
    doing = DEPTH_PHRASES.get(depth, DEPTH_PHRASES["using"])
    if title:
        clean = " ".join(title.split())[:80]
        return f"{article(clean)} {clean} who {doing}"
    field = _in_sentence(label_for(groups[0])) if groups else "any field"
    return f"someone in {field} who {doing}"


def demand(skills_per_job: list[list[str]]) -> dict[str, tuple[int, str]]:
    """How many jobs ask for each skill, with its most common spelling."""
    counts: Counter[str] = Counter()
    names: dict[str, Counter[str]] = {}
    for skills in skills_per_job:
        for key, name in {canonical(s): s.strip() for s in skills if s.strip()}.items():
            counts[key] += 1
            names.setdefault(key, Counter())[name] += 1
    return {key: (count, names[key].most_common(1)[0][0]) for key, count in counts.items()}
