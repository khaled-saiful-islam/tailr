"""Deterministic checks for Learn's writing, in the spirit of ADR 0003 (truth-locked).

Applied before anyone sees a summary, explainer or lab:
1. Every number (versions, prices, percentages) must appear in the sources. Small counting
   numbers (0 to 10) are allowed: "open 2 tabs" is instruction, not a claim.
2. Every web address must appear in the sources.
3. No unfilled [placeholders] in prose (citations like [1] are fine). Numbers inside code
   are instructions, not claims; versions are checked everywhere.
4. Lab steps are checked against the sources they cite (all of them when they cite none);
   a tool must be in the sources or an everyday tool (Python, a text editor, a spreadsheet).
Prose that fails loses the sentence; a step that fails is left out. The AI judge then
catches claims the rules can't see.
"""

from __future__ import annotations

import re

from app.modules.kits.checks import numbers_in
from app.modules.kits.interview_checks import split_sentences

ALLOWED_NUMBERS = frozenset(str(n) for n in range(11))
_VERSION = re.compile(r"(?<![\w.])v?(\d+(?:\.\d+){2,})(?![\w.])")
_URL = re.compile(r"https?://[^\s)\]>\"'`]+")
# A blank left for the reader ("[your topic]"); citations like [1] or [2, 3] are not blanks.
_PLACEHOLDER = re.compile(
    r"\[[a-z][a-z _/-]{1,38}\]|\{\{[^}]*\}\}|\b(?:TODO|TBD|lorem ipsum)\b", re.I
)
_CODE = re.compile(r"```.*?```|`[^`\n]*`", re.S)


def _norm_url(url: str) -> str:
    return url.rstrip(".,;:!?").rstrip("/").casefold()


def urls_in(text: str) -> set[str]:
    return {_norm_url(url) for url in _URL.findall(text)}


def versions_in(text: str) -> set[str]:
    """Dotted versions such as 0.40.22 (plain number checks can't read them)."""
    return set(_VERSION.findall(text))


def without_code(text: str) -> str:
    """The prose: inline code and code blocks hold instructions, not claims."""
    return _CODE.sub(" ", text)


def unsupported_numbers(text: str, sources: str) -> set[str]:
    plain = numbers_in(text) - numbers_in(sources) - ALLOWED_NUMBERS
    return plain | (versions_in(text) - versions_in(sources))


def unsupported_urls(text: str, sources: str, source_urls: list[str]) -> set[str]:
    known = urls_in(sources) | {_norm_url(url) for url in source_urls}
    return {
        url
        for url in urls_in(text)
        if not any(k.startswith(url) or url.startswith(k) for k in known)
    }


def has_placeholder(text: str) -> bool:
    return bool(_PLACEHOLDER.search(text))


def problem(text: str, sources: str, source_urls: list[str], *, prose: bool = True) -> str | None:
    """Why this text can't be shown as written, or None when it passes. Plain numbers count
    as claims only in prose; a version is a claim anywhere, code included."""
    words = without_code(text) if prose else ""
    if has_placeholder(words):
        return "had an unfilled placeholder"
    numbers = unsupported_numbers(words, sources) | (versions_in(text) - versions_in(sources))
    if numbers:
        return f"used a number not in the sources ({', '.join(sorted(numbers))})"
    urls = unsupported_urls(text, sources, source_urls)
    if urls:
        return "linked to a page not in the sources"
    return None


def keep_supported(text: str, sources: str, source_urls: list[str]) -> tuple[str, int]:
    """The text without sentences that fail the rules, and how many were removed."""
    kept, removed = [], 0
    for sentence in split_sentences(text.strip()):
        if problem(sentence, sources, source_urls) is None:
            kept.append(sentence)
        else:
            removed += 1
    return " ".join(kept).strip(), removed
