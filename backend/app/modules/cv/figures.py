"""The results in an achievement (38%, RM 1.2 million, 40,000, 3x) in bold, so a reader
skimming the page lands on them. Small counts, years and version numbers are left alone:
"a team of 4 since 2021" has no result in it.
"""

from __future__ import annotations

import re

from markupsafe import Markup, escape

_CURRENCY = r"(?:RM|USD|US\$|S\$|SGD|MYR|EUR|GBP|\$|£|€)"
_SCALE = r"(?:k|K|M|B|bn|thousand|million|billion|ribu|juta|bilion)"
_NUMBER = r"\d+(?:,\d{3})*(?:\.\d+)?"
_FIGURE = re.compile(
    r"(?<![\w.,])(?:"
    rf"{_CURRENCY}\s?{_NUMBER}(?:\s?{_SCALE})?"  # RM 1.2 million, $3.5M, USD 250k
    rf"|{_NUMBER}\s?%"  # 38%, 12.5 %
    rf"|{_NUMBER}\s?[x\u00d7]"  # 3x faster (or the times sign)
    rf"|{_NUMBER}\s?{_SCALE}"  # 30 million, 250k
    r"|\d{1,3}(?:,\d{3})+(?:\.\d+)?\+?"  # 40,000 or 40,000+
    r"|(?!(?:19|20)\d\d(?!\d))\d{3,}(?:\.\d+)?\+?"  # 200, 1200, but not the year 2021
    r")(?!\w)"
)


def bold_figures(text: str) -> Markup:
    """The text, HTML-escaped, with each figure wrapped in <b>."""
    parts: list[str] = []
    last = 0
    for match in _FIGURE.finditer(text):
        parts.append(escape(text[last : match.start()]))
        parts.append(Markup("<b>{}</b>").format(match.group()))
        last = match.end()
    parts.append(escape(text[last:]))
    return Markup("").join(parts)
