"""The instructions behind Tailr's take on a match."""

import re

from app.modules.matching.review import REVIEW_SYSTEM


def test_no_ready_made_sentence_to_copy() -> None:
    """The AI once repeated its example, word for word, to people it wasn't true for."""
    quoted = re.findall(r'"([^"]+)"', REVIEW_SYSTEM)
    assert [text for text in quoted if len(text.split()) > 5] == []
