"""An explainer takes three to four minutes when Listen reads it aloud, never more than four."""

from __future__ import annotations

from app.modules.learn import explainer_fit as fit
from app.modules.learn.models import LearnPiece
from app.modules.learn.pieces import Source, _system
from app.modules.learn.professions import GROUPS


def _piece() -> LearnPiece:
    return LearnPiece(depth="using", group_key=GROUPS[0].key, language="en")


def _sentences(count: int, words: int = 10) -> list[str]:
    return [" ".join(["word"] * (words - 1)) + f" s{n}." for n in range(count)]


def test_never_more_than_four_minutes_aloud_is_at_most_500_words() -> None:
    # Listen reads about 134 words a minute (983 words took 7 min 18 s; 522 took 3 min 54 s).
    assert fit.MIN_WORDS == 380
    assert fit.MAX_WORDS == 500  # about 3.7 minutes: room for numbers read out in full
    system = _system(_piece(), thin=False)
    assert "420 to 480 words" in system
    assert "never more than four" in system
    assert "five" not in system  # the reader is never told there's more time


def test_each_part_is_asked_to_be_short_enough_to_fit() -> None:
    system = _system(_piece(), thin=False)
    assert "2 or 3 paragraphs of 4 or 5 sentences" in system
    assert "about 180 to 220 words" in system
    assert "3 or 4 short points" in system
    assert "up to 3 words or names" in system
    assert "about 150 to 250" not in _system(_piece(), thin=True)  # background is short too


def test_the_post_is_told_in_full_paragraph_by_paragraph() -> None:
    system = _system(_piece(), thin=False)
    assert "- details:" in system
    assert "paragraphs" in system
    assert "- background: an empty list" in system


def test_a_short_story_gets_general_background() -> None:
    system = _system(_piece(), thin=True)
    assert "- background: an empty list" not in system
    assert "general ideas" in system
    assert "name no product, company" in system


def test_words_counts_everything_the_reader_reads() -> None:
    kept = {"gist": ["One two three."], "details.0": ["Four five.", "Six."], "terms": ["Seven: x"]}
    assert fit.words(kept) == 8


def test_sources_are_thin_under_420_words() -> None:
    def source(words: int) -> Source:
        return Source(1, "Acme", "https://acme.dev", " ".join(["word"] * words))

    assert fit.THIN_WORDS == 420
    assert fit.thin([source(300), source(119)])
    assert not fit.thin([source(300), source(120)])


def test_too_long_loses_background_first_then_later_detail() -> None:
    kept = {
        "gist": _sentences(3),
        "details.0": _sentences(12),
        "details.1": _sentences(12),
        "how_it_works": _sentences(5),
        "background.0": _sentences(10),
        "background.1": _sentences(6),
    }
    assert fit.words(kept) == 480
    assert fit.trim(kept) == kept  # fits: nothing goes

    longer = {**kept, "details.2": _sentences(12)}  # 600 words
    trimmed = fit.trim(longer)
    assert fit.words(trimmed) <= fit.MAX_WORDS
    assert trimmed["background.1"] == []  # the last background paragraph went first
    assert trimmed["background.0"] == _sentences(6)
    assert trimmed["details.2"] == longer["details.2"]  # the post itself is kept
    assert longer["background.1"] == _sentences(6)  # and what it was given is unchanged

    # Without background, the post's later detail goes, never its first paragraph.
    no_background = {k: v for k, v in longer.items() if not k.startswith("background")}
    huge = {**no_background, "details.1": _sentences(100)}
    trimmed = fit.trim(huge)
    assert fit.words(trimmed) <= fit.MAX_WORDS
    assert trimmed["details.0"] == huge["details.0"]


def test_a_short_draft_is_told_how_long_to_be() -> None:
    note = fit.too_short(300)
    assert "300 words" in note
    assert "420 to 480" in note
    assert "add about 120 words" in note
    assert "read aloud" in note
    assert "add about 100 words" in fit.too_short(370)  # always a real step up
