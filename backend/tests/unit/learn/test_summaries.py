"""A post's summary: the gist of the post in three or four plain sentences."""

from __future__ import annotations

from typing import Any

from app.ai.fake import FakeAIClient
from app.modules.learn import summaries
from app.modules.learn.ai_schemas import SummaryDraft
from app.modules.learn.models import LearnPost

TEXT = (
    "Acme released Evals 2 on Monday. It scores agents on 40 real tasks. "
    "Teams can run it free on their own data. It works with any model."
)


def _post(**changes: Any) -> LearnPost:
    values: dict[str, Any] = {
        "url": "https://acme.dev/blog/evals",
        "title": "Acme Evals 2",
        "text": TEXT,
        "excerpt": None,
    }
    return LearnPost(**{**values, **changes})


def _answer(*sentences: str) -> Any:
    return lambda messages, schema: SummaryDraft(sentences=list(sentences))


async def test_the_summary_is_three_or_four_sentences_of_the_gist(fake_ai: FakeAIClient) -> None:
    fake_ai.on("learn.summary", _answer("Acme released Evals 2 on Monday."))
    await summaries.write(_post(), "using", "en")
    system = fake_ai.calls_for("learn.summary")[0].messages[0]["content"]
    assert "three or four sentences" in system
    assert "gist" in system
    # Heard on its own, without the title, it still says what it's about.
    assert "without the title" in system


async def test_four_sentences_are_kept_and_a_fifth_is_not(fake_ai: FakeAIClient) -> None:
    fake_ai.on(
        "learn.summary",
        _answer(
            "Acme released Evals 2 on Monday.",
            "It scores agents on 40 real tasks.",
            "Teams can run it free on their own data.",
            "It works with any model.",
            "It is the best tool ever made.",
        ),
    )
    assert await summaries.write(_post(), "using", "en") == (
        "Acme released Evals 2 on Monday. It scores agents on 40 real tasks. "
        "Teams can run it free on their own data. It works with any model."
    )


async def test_sentences_count_as_written_not_as_the_model_groups_them(
    fake_ai: FakeAIClient,
) -> None:
    fake_ai.on(
        "learn.summary",
        _answer(
            "Acme released Evals 2 on Monday. It scores agents on 40 real tasks.",
            "Teams can run it free on their own data. It works with any model. It is open.",
        ),
    )
    assert await summaries.write(_post(text=TEXT + " It is open."), "using", "en") == (
        "Acme released Evals 2 on Monday. It scores agents on 40 real tasks. "
        "Teams can run it free on their own data. It works with any model."
    )


def test_a_long_summary_loses_its_last_sentence_but_keeps_three() -> None:
    long = " ".join(["word"] * 30)
    four = [f"{long} one.", f"{long} two.", f"{long} three.", "Four."]
    assert summaries.fit(" ".join(four)) == " ".join(four)  # 97 words: fits
    over = [f"{long} one.", f"{long} two.", f"{long} three.", f"{long} four."]
    assert summaries.fit(" ".join(over)) == " ".join(over[:3])
    # Three long sentences stay: the gist needs them more than it needs to be short.
    longer = " ".join(["word"] * 40)
    three = [f"{longer} one.", f"{longer} two.", f"{longer} three."]
    assert summaries.fit(" ".join([*three, "Four."])) == " ".join(three)


async def test_it_is_told_about_the_post_not_in_its_voice(fake_ai: FakeAIClient) -> None:
    fake_ai.on("learn.summary", _answer("Acme released Evals 2 on Monday."))
    await summaries.write(_post(), "using", "en")
    system = fake_ai.calls_for("learn.summary")[0].messages[0]["content"]
    assert "third person" in system
    assert "one sentence per item" in system


async def test_a_sentence_with_a_number_the_post_does_not_have_is_left_out(
    fake_ai: FakeAIClient,
) -> None:
    fake_ai.on(
        "learn.summary",
        _answer("Acme released Evals 2 on Monday.", "It is used by 12,345 teams."),
    )
    assert await summaries.write(_post(), "using", "en") == "Acme released Evals 2 on Monday."


async def test_a_post_with_no_text_gets_no_summary(fake_ai: FakeAIClient) -> None:
    assert await summaries.write(_post(text=None), "using", "en") is None
    assert fake_ai.calls_for("learn.summary") == []
