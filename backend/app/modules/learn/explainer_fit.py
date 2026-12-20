"""How long an explainer is: three to four minutes when Listen reads it, never more than four.

Listen reads about 134 words a minute, pauses included (a 983-word explainer took 7 min 18 s),
so that's 420 to 480 words, at least `MIN_WORDS` and at most `MAX_WORDS`. The page still
calls it a 5-min explainer. Read on screen, it takes two to three minutes.

The checked explainer is kept as items (sentences, points, terms) under the names of its
parts; a paragraph's part is named with its place ("details.0").

* Shorter than `MIN_WORDS`: written once more, told how long to be (`too_short`).
* Longer than `MAX_WORDS`: the last sentences go, general background first, then the
  post's later detail; never the post's first paragraph of detail or the other parts.
* Sources under `THIN_WORDS` words in all are too short to fill it: the explainer looks for
  more reports of the story (`more_reports`), then adds general background.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from typing import Protocol

MIN_WORDS = 380
MAX_WORDS = 500  # about 3.7 minutes aloud: room for numbers, which take longer to say
THIN_WORDS = 420
TARGET = "420 to 480 words"
TARGET_LOW = 420
DETAILS, BACKGROUND = "details", "background"


class _HasText(Protocol):
    @property
    def text(self) -> str: ...


def count(text: str) -> int:
    return len(text.split())


def words(kept: Mapping[str, Sequence[str]]) -> int:
    """Every word the reader reads."""
    return sum(count(item) for items in kept.values() for item in items)


def thin(sources: Iterable[_HasText]) -> bool:
    """Too little to say three minutes' worth."""
    return sum(count(source.text) for source in sources) < THIN_WORDS


def paragraphs(kept: Mapping[str, Sequence[str]], part: str) -> list[str]:
    """A part's paragraphs, in order, each its kept sentences; empty paragraphs left out."""
    return [" ".join(items) for key, items in kept.items() if key.startswith(f"{part}.") and items]


def _place(key: str) -> int:
    return int(key.rsplit(".", 1)[1])


def _trimmable(kept: Mapping[str, Sequence[str]]) -> list[str]:
    """What may lose sentences, in the order it loses them."""

    def latest_first(part: str) -> list[str]:
        keys = [key for key in kept if key.startswith(f"{part}.")]
        return sorted(keys, key=_place, reverse=True)

    details = [key for key in latest_first(DETAILS) if _place(key) > 0]
    return [*latest_first(BACKGROUND), *details]


def trim(kept: Mapping[str, Sequence[str]]) -> dict[str, list[str]]:
    """The explainer cut to `MAX_WORDS`, from the end of what matters least."""
    fitted = {key: list(items) for key, items in kept.items()}
    over = words(fitted) - MAX_WORDS
    for key in _trimmable(fitted):
        while over > 0 and fitted[key]:
            over -= count(fitted[key].pop())
    return fitted


def too_short(length: int) -> str:
    """What to tell the writer when the checked explainer came out short."""
    return (
        f"The explainer came to {length} words after the check; it needs {TARGET}, three to "
        f"four minutes when read aloud, so add about {max(TARGET_LOW - length, 100)} words of "
        "what the sources say: another paragraph in the details, of 4 or 5 sentences, telling "
        "more of the post. Never guess to fill it out: add only what the sources say."
    )
