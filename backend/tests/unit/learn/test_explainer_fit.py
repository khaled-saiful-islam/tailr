"""An explainer takes three to four minutes to read, never more than five."""

from __future__ import annotations

from app.modules.learn import explainer_fit as fit
from app.modules.learn.models import LearnPiece
from app.modules.learn.pieces import Source, _system
from app.modules.learn.professions import GROUPS


def _piece() -> LearnPiece:
    return LearnPiece(depth="using", group_key=GROUPS[0].key, language="en")


def _sentences(count: int, words: int = 10) -> list[str]:
    return [" ".join(["word"] * (words - 1)) + f" s{n}." for n in range(count)]


def test_three_to_four_minutes_is_about_800_to_1000_words() -> None:
    assert fit.MIN_WORDS == 700  # three minutes at an easy 230 words a minute
    assert fit.MAX_WORDS == 1150  # five minutes
    system = _system(_piece(), thin=False)
    assert "800 to 1,000 words" in system
    assert "never more than five" in system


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


def test_sources_are_thin_under_800_words() -> None:
    def source(words: int) -> Source:
        return Source(1, "Acme", "https://acme.dev", " ".join(["word"] * words))

    assert fit.THIN_WORDS == 800
    assert fit.thin([source(500), source(299)])
    assert not fit.thin([source(500), source(300)])


def test_too_long_loses_background_first_then_later_detail() -> None:
    kept = {
        "gist": _sentences(3),
        "details.0": _sentences(30),
        "details.1": _sentences(30),
        "how_it_works": _sentences(10),
        "background.0": _sentences(20),
        "background.1": _sentences(20),
    }
    assert fit.words(kept) == 1130
    assert fit.trim(kept) == kept  # fits: nothing goes

    longer = {**kept, "details.2": _sentences(30)}  # 1430 words
    trimmed = fit.trim(longer)
    assert fit.words(trimmed) <= fit.MAX_WORDS
    assert trimmed["background.1"] == []  # the last background paragraph went first
    assert trimmed["background.0"] == _sentences(12)
    assert trimmed["details.2"] == longer["details.2"]  # the post itself is kept
    assert longer["background.1"] == _sentences(20)  # and what it was given is unchanged

    # Without background, the post's later detail goes, never its first paragraph.
    no_background = {k: v for k, v in longer.items() if not k.startswith("background")}
    huge = {**no_background, "details.1": _sentences(100)}
    trimmed = fit.trim(huge)
    assert fit.words(trimmed) <= fit.MAX_WORDS
    assert trimmed["details.0"] == huge["details.0"]


def test_a_short_draft_is_told_how_long_to_be() -> None:
    note = fit.too_short(420)
    assert "420 words" in note
    assert "800 to 1,000" in note
    assert "add about 380 words" in note
    assert "add about 100 words" in fit.too_short(760)  # always a real step up
