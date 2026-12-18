"""Guess a person's Learn settings from their CV and Search settings.

* Groups (at most 2): the wanted job's group first (from Search settings roles), then the
  current field (latest job title) when it differs.
* Depth: from the CV (an AI engineer starts at "building").
* Topics: from CV skills and the roles they want.

The first guess is made from keywords at once, so the page never waits. The AI refines it
once in the background (it reads job titles better), and anything the person changed is
never overwritten.
"""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass

from app.ai.client import get_ai
from app.core.errors import AppError
from app.core.logging import get_logger
from app.modules.learn import prompts
from app.modules.learn.ai_schemas import SettingsGuess
from app.modules.learn.professions import BY_KEY, FALLBACK, STUDENTS, is_technical, match_title
from app.modules.learn.schemas import MAX_GROUPS, tidy_topics
from app.modules.profile.document import ProfileDocument
from app.modules.radar.settings import RadarSettings

log = get_logger(__name__)

_BUILDING = re.compile(
    r"\b(machine learning|deep learning|ml engineer|ai engineer|data scientist|llms?|"
    r"pytorch|tensorflow|hugging ?face|langchain|rag|retrieval-augmented|fine-tun\w*|"
    r"computer vision|nlp|mlops|generative ai|transformers?)\b",
    re.I,
)
_USING = re.compile(
    r"\b(ai|chatgpt|copilot|gemini|claude|prompt\w*|automation|power automate|zapier|"
    r"python|sql|power bi|tableau)\b",
    re.I,
)
TOPIC_CATEGORIES = ("tool", "technical", "domain")
MAX_SKILL_TOPICS = 12


@dataclass(frozen=True)
class Background:
    """What Learn may read about a person: their CV and the roles they search for."""

    document: ProfileDocument | None
    roles: tuple[str, ...]

    @property
    def has_profile(self) -> bool:
        return self.document is not None and not self.document.is_empty

    @property
    def eligible(self) -> bool:
        return self.has_profile or bool(self.roles)

    @property
    def title(self) -> str | None:
        if self.document and self.document.experiences:
            return self.document.experiences[0].title
        return None


@dataclass(frozen=True)
class Guess:
    groups: list[str]
    depth: str
    topics: list[str]


def background(document: ProfileDocument | None, radar: RadarSettings | None) -> Background:
    return Background(document=document, roles=tuple(radar.roles) if radar else ())


def _groups(wanted: str | None, current: str | None, info: Background) -> list[str]:
    keys = [key for key in (wanted, current) if key in BY_KEY]
    if not keys:
        has_work = bool(info.document and info.document.experiences)
        keys = [FALLBACK if has_work else STUDENTS]
    return list(dict.fromkeys(keys))[:MAX_GROUPS]


def _text(info: Background) -> str:
    if info.document is None:
        return " ".join(info.roles)
    doc = info.document
    parts = [doc.basics.headline or "", doc.basics.summary or "", *info.roles]
    parts += [role.title for role in doc.experiences[:3]]
    parts += [bullet.text for role in doc.experiences[:2] for bullet in role.bullets]
    parts += [skill.name for skill in doc.skills]
    return " ".join(parts)


def guess_depth(info: Background, groups: list[str]) -> str:
    text = _text(info)
    if _BUILDING.search(text):
        return "building"
    if _USING.search(text) or is_technical(groups):
        return "using"
    return "new"


def guess_topics(info: Background) -> list[str]:
    skills: list[str] = []
    if info.document:
        ordered = sorted(
            info.document.skills,
            key=lambda s: (
                TOPIC_CATEGORIES.index(s.category)
                if s.category in TOPIC_CATEGORIES
                else len(TOPIC_CATEGORIES)
            ),
        )
        skills = [skill.name for skill in ordered if skill.category != "soft"]
    return tidy_topics([*skills[:MAX_SKILL_TOPICS], *info.roles])


def keyword_guess(info: Background) -> Guess:
    wanted = next((key for role in info.roles if (key := match_title(role))), None)
    groups = _groups(wanted, match_title(info.title), info)
    return Guess(groups=groups, depth=guess_depth(info, groups), topics=guess_topics(info))


def _describe(info: Background) -> str:
    lines = [f"Roles they are searching for: {', '.join(info.roles) or 'none'}"]
    if info.document:
        doc = info.document
        lines.append(f"Headline: {doc.basics.headline or '-'}")
        lines += [f"Job: {role.title} at {role.company}" for role in doc.experiences[:4]]
        lines.append(f"Skills: {', '.join(skill.name for skill in doc.skills[:40]) or '-'}")
        if doc.education:
            school = doc.education[0]
            lines.append(f"Education: {school.qualification or ''} {school.field or ''}".strip())
    return "\n".join(lines)


async def ai_guess(info: Background, user_id: uuid.UUID) -> Guess | None:
    """The AI's reading of the person's titles and skills; None when AI is off or failing."""
    try:
        answer = await get_ai().structured(
            [
                {"role": "system", "content": prompts.SETTINGS_SYSTEM},
                {"role": "user", "content": _describe(info)},
            ],
            SettingsGuess,
            purpose="learn.settings",
            user_id=user_id,
            temperature=0.0,
            max_tokens=400,
        )
    except AppError as error:
        log.info("learn_settings_ai_unavailable", error=error.code)
        return None
    groups = _groups(answer.wanted_group, answer.current_group, info)
    topics = tidy_topics(answer.topics) or guess_topics(info)
    return Guess(groups=groups, depth=answer.depth, topics=topics)
