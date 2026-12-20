"""Read-aloud audio: what is read, made once, cached, shared.

Only post summaries and explainers are sent to text to speech; nothing from a CV. A post's
summary is read without its title: the title is on the screen, and the summary says what
it's about.
Cache hits are free; new audio counts against 60 an hour per person.

ILMU's voice is trained mostly on Malaysian speech. Prose comes out in good English, but
code-like words sent as they are ("anthropic-sdk-python v2.21.0", `id`) come out as
Malay-sounding gibberish, so `spoken` rewrites those as words first. The voice is Mentora's
(voice_1, ILMU's warm female voice) at the calmest pace ILMU allows, with a breath between
sentences.
"""

from __future__ import annotations

import re
import uuid

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.client import get_ai
from app.core import rate_limit
from app.core.config import get_settings
from app.modules.learn.models import LearnAudio
from app.modules.learn.schemas import ExplainerContent

AUDIO_PER_HOUR = 60
PURPOSE = "learn.audio"
LIMIT_MESSAGE = "That's a lot of audio for one hour. Try again a little later."
ENDINGS = (".", "!", "?", "…")
# Part of every cache key: change it when what is read (or how) changes, so old audio is
# made again instead of reused. r4: speakable text, a set pace, a breath between sentences.
# r5: a post's summary without its title, and summaries of three or four sentences.
READING = "r5"
# A blank line between sentences: the voice pauses a little longer than at a full stop
# alone, which keeps a calm pace without sounding flat.
BREATH = "\n\n"
_SENTENCE_END = re.compile(r"(?<=[.!?…])\s+")

_MARKS = re.compile(r"`|\*\*")
# A hyphen, slash or underscore inside a name: "sdk-python", "unslothai/unsloth",
# "V4.1-Flash". Not between two numbers, so dates and ranges stay as they are.
_JOINER = re.compile(r"(?<=[A-Za-z])[-/_](?=[A-Za-z0-9])|(?<=[0-9])[-/_](?=[A-Za-z])")
_PINNED = re.compile(r"\s*==\s*(?=\d)")  # "langgraph==1.2.0": the version it pins
_PREFIXED = re.compile(r"\b([vV])(\d+(?:\.\d+)*)\b")  # v2, v2.21.0, V4.1
_DOTTED = re.compile(r"(?<![\d.$])\d+(?:\.\d+){2,}")  # 1.15.52; not 3.5 or $1.50
_ONES = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
]
_TENS = ["_", "_", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]


def _number(digits: str) -> str:
    """0 to 999 as English words; anything else (1214, 05) stays as digits."""
    n = int(digits)
    if n >= 1000 or (len(digits) > 1 and digits.startswith("0")):
        return digits
    if n < 20:
        return _ONES[n]
    if n < 100:
        tens, ones = divmod(n, 10)
        return _TENS[tens] + (f"-{_ONES[ones]}" if ones else "")
    hundreds, rest = divmod(n, 100)
    return f"{_ONES[hundreds]} hundred" + (f" {_number(str(rest))}" if rest else "")


def _version(number: str) -> str:
    """ "2.21.0" -> "two point twenty-one point zero" """
    return " point ".join(_number(part) for part in number.split("."))


def spoken(text: str) -> str:
    """The text as it should be said: code marks dropped, names and versions as words."""
    text = _MARKS.sub("", text)
    text = _JOINER.sub(" ", text)
    text = _PINNED.sub(" version ", text)
    text = _PREFIXED.sub(lambda m: f"{'version' if m[1] == 'v' else 'V'} {_version(m[2])}", text)
    text = _DOTTED.sub(lambda m: _version(m[0]), text)
    return " ".join(text.split())


def _sentence(text: str) -> str:
    cleaned = spoken(text)
    if not cleaned:
        return ""
    return cleaned if cleaned.endswith(ENDINGS) else f"{cleaned}."


def _join(parts: list[str]) -> str:
    sentences = (_sentence(part) for part in parts)
    return BREATH.join(_SENTENCE_END.sub(BREATH, text) for text in sentences if text)


def post_text(summary: str) -> str:
    """The post's summary as one natural read; the title is on the screen, not read."""
    return _join([summary])


def explainer_text(title: str, content: ExplainerContent) -> str:
    """As the page reads: the title, the gist, the post in full, how it works, any
    background, the example (it says it's made up), why it matters, the key points, then
    each term and what it means."""
    example = content.example
    return _join(
        [
            title,
            content.gist,
            *content.details,
            content.how_it_works,
            *content.background,
            example.situation,
            example.before,
            example.after,
            content.why_it_matters,
            *content.key_points,
            *(f"{item.term}: {item.meaning}" for item in content.terms),
        ]
    )


def post_key(post_id: uuid.UUID, depth: str, language: str) -> str:
    return f"post:{post_id}:{depth}:{language}"


def piece_key(piece_id: uuid.UUID) -> str:
    return f"piece:{piece_id}"


async def speak(
    db: AsyncSession, user_id: uuid.UUID, *, key: str, post_id: uuid.UUID, text: str
) -> bytes:
    """The cached audio for this key and voice, or new audio (limited per person)."""
    settings = get_settings()
    voice, speed = settings.learn_tts_voice, settings.learn_tts_speed
    key = f"{key}:{READING}:x{speed:g}"
    cached = await db.scalar(
        select(LearnAudio.data).where(LearnAudio.key == key, LearnAudio.voice == voice)
    )
    if cached is not None:
        return bytes(cached)
    limit_key = f"learn-audio:{user_id}"
    await rate_limit.enforce(
        limit_key, limit=AUDIO_PER_HOUR, window_seconds=3600, message=LIMIT_MESSAGE
    )
    try:
        data = await get_ai().speech(
            text, voice=voice, speed=speed, purpose=PURPOSE, user_id=user_id
        )
    except Exception:
        # Nothing was made, so it doesn't count: an outage mustn't use up the hour.
        await rate_limit.refund(limit_key)
        raise
    await db.execute(
        insert(LearnAudio)
        .values(id=uuid.uuid4(), key=key, voice=voice, post_id=post_id, data=data)
        .on_conflict_do_nothing(constraint="uq_learn_audio_key_voice")
    )
    return data
