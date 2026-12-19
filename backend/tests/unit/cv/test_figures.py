"""Figures in an achievement: the numbers a reader's eye should land on, made bold."""

from __future__ import annotations

import pytest
from markupsafe import Markup

from app.modules.cv.figures import bold_figures


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Cut serving cost by 38%.", "Cut serving cost by <b>38%</b>."),
        ("Raised conversion 12.5 %", "Raised conversion <b>12.5 %</b>"),
        (
            "Used by 40,000 staff across 3 countries.",
            "Used by <b>40,000</b> staff across 3 countries.",
        ),
        ("Saved RM 1.2 million a year.", "Saved <b>RM 1.2 million</b> a year."),
        ("Saved RM2 juta setahun.", "Saved <b>RM2 juta</b> setahun."),
        ("Grew revenue to $3.5M.", "Grew revenue to <b>$3.5M</b>."),
        ("Closed USD 250k in deals.", "Closed <b>USD 250k</b> in deals."),
        ("Made search 3x faster.", "Made search <b>3x</b> faster."),
        ("Served 30 million events a day.", "Served <b>30 million</b> events a day."),
        ("Answered 1200 tickets a month.", "Answered <b>1200</b> tickets a month."),
        ("Served 200 customers a day.", "Served <b>200</b> customers a day."),
        # Small counts, years and versions are not results.
        ("Led a team of 4 engineers since 2021.", "Led a team of 4 engineers since 2021."),
        ("Moved to Python 3.12 in Q3.", "Moved to Python 3.12 in Q3."),
        ("Ran a 4-week A/B test.", "Ran a 4-week A/B test."),
    ],
)
def test_figures_are_bold(text: str, expected: str) -> None:
    assert bold_figures(text) == Markup(expected)


def test_everything_else_is_escaped() -> None:
    result = bold_figures("<script>alert('50%')</script> & 90% of <b>9</b>")
    assert isinstance(result, Markup)
    assert result == Markup(
        "&lt;script&gt;alert(&#39;<b>50%</b>&#39;)&lt;/script&gt; &amp; <b>90%</b> of "
        "&lt;b&gt;9&lt;/b&gt;"
    )


def test_an_entity_is_never_split() -> None:
    """Escaping first and matching after would bold the 39 inside &#39;."""
    assert bold_figures("'%") == Markup("&#39;%")


def test_empty_text() -> None:
    assert bold_figures("") == Markup("")
