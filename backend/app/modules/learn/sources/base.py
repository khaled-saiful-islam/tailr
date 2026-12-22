"""The contract every Learn source implements, like job sources (`modules/sources/base.py`).

A source turns "what's new?" into `RawPost`s. It never sees a person: collection is shared,
hourly, and the same for everyone. Adding a source is a new module and a registry entry.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Protocol


@dataclass(frozen=True)
class RawPost:
    url: str
    title: str
    source_key: str
    source_name: str
    source_kind: str  # feed | hn | github | hf | arxiv | web
    official: bool = False  # the vendor's own blog, changelog, release or paper
    published_at: datetime | None = None
    excerpt: str | None = None
    # The full text when the source gives it (release notes, an abstract); else read later.
    text: str | None = None
    # A plain-text version to read instead of the page (a README or model card).
    text_url: str | None = None
    hint_groups: tuple[str, ...] = ()
    extra_sources: tuple[tuple[str, str], ...] = ()  # (name, url): e.g. the HN discussion


@dataclass
class SourceResult:
    key: str
    posts: list[RawPost] = field(default_factory=list)
    error: str | None = None
    calls: int = 0


FOR_ANY_JOB = "everyday_work"


def has_readers(groups: tuple[str, ...], followed: frozenset[str] | None) -> bool:
    """Whether anyone would read a source serving these profession groups. General sources
    (no groups, or any job) always have readers; None means don't check."""
    if followed is None or not groups or FOR_ANY_JOB in groups:
        return True
    return not followed.isdisjoint(groups)


class LearnSourceError(Exception):
    """A source couldn't answer (down, changed its format, refused us)."""

    def __init__(self, message: str, *, transient: bool = False) -> None:
        super().__init__(message)
        # Only for now (no answer, a 5xx, too many requests): worth asking again soon.
        self.transient = transient


class LearnSource(Protocol):
    key: str
    label: str

    async def fetch(self, now: datetime) -> list[RawPost]: ...
