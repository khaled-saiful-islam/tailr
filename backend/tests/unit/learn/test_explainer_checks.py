"""What the explainer is written from, and how its text is checked."""

from __future__ import annotations

from typing import Any

from app.core.config import get_settings
from app.modules.learn.checks import problem
from app.modules.learn.models import LearnPost
from app.modules.learn.pieces import judge_text, other_links, post_text

SOURCE = "Use the Acme evals API."


def _post(**changes: Any) -> LearnPost:
    values: dict[str, Any] = {
        "url": "https://acme.dev/blog/evals",
        "title": "Acme evals",
        "source_name": "Acme",
        "text": None,
        "excerpt": None,
        "other_sources": [],
    }
    return LearnPost(**{**values, **changes})


def test_the_judge_reads_one_kind_of_hyphen_and_space() -> None:
    assert judge_text("Qwen3.5\u20110.8B \u2013 a\u00a0model") == "Qwen3.5-0.8B - a model"


def test_citations_are_not_placeholders_but_blanks_are() -> None:
    assert problem("Open the API page, as shown in [1] and [2, 3].", SOURCE, []) is None
    assert problem("Write about [your topic] here.", SOURCE, []) == "had an unfilled placeholder"


def test_numbers_in_inline_code_are_instructions_but_versions_are_claims() -> None:
    assert problem("Run `ffmpeg -crf 23 -pix_fmt yuv420p out.mp4`.", SOURCE, []) is None
    assert problem("It costs RM 500 a month.", SOURCE, []) is not None
    assert problem("Run `pip install acme==1.2.3`.", SOURCE, []) is not None


def test_the_whole_post_is_read_up_to_the_limit() -> None:
    limit = get_settings().learn_text_max_chars
    long = "word " * (limit // 2)
    assert post_text(_post(text=long)) == long[:limit]
    assert len(post_text(_post(text=long))) == limit
    # The longer of the text and the excerpt; nothing when there's neither.
    assert post_text(_post(text="Short.", excerpt="A longer excerpt.")) == "A longer excerpt."
    assert post_text(_post()) == ""


def test_other_reports_are_web_pages_not_discussion_threads() -> None:
    post = _post(
        other_sources=[
            {"name": "Hacker News discussion", "url": "https://news.ycombinator.com/item?id=1"},
            {"name": "The Batch", "url": "https://batch.dev/acme"},
            {"name": "Not a page", "url": "mailto:hello@acme.dev"},
            {"name": "", "url": "http://plain.dev/acme"},
        ]
    )
    assert other_links(post) == [
        {"name": "The Batch", "url": "https://batch.dev/acme"},
        {"name": "plain.dev", "url": "http://plain.dev/acme"},
    ]
    assert other_links(_post(other_sources=None)) == []
