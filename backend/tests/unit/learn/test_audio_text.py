"""What gets read aloud: only post summaries and explainers."""

from __future__ import annotations

from app.modules.learn.audio import explainer_text, post_text, spoken
from app.modules.learn.schemas import ExampleOut, ExplainerContent, TermOut


def _content(**changes: object) -> ExplainerContent:
    values: dict[str, object] = {
        "gist": "LoRA lets you tune a model on one GPU. It ships today",
        "how_it_works": "It trains a small adapter.",
        "example": ExampleOut(
            field="Data science",
            situation="Say you answer tickets.",
            before="Today you write each reply.",
            after="With LoRA, a model drafts them",
        ),
        "why_it_matters": "It makes custom models affordable",
        "key_points": ["Load the base model first.", "Adapters are small files"],
        "terms": [TermOut(term="LoRA", meaning="a way to tune a model cheaply")],
    }
    return ExplainerContent(**{**values, **changes})  # type: ignore[arg-type]


def test_post_text_is_the_summary_alone_without_the_title() -> None:
    assert post_text("OpenAI shipped GPT-6. It has an agents API.") == (
        "OpenAI shipped GPT 6.\n\nIt has an agents API."
    )


def test_each_sentence_gets_a_breath_after_it() -> None:
    # A blank line makes the voice pause a little longer than after a full stop alone.
    assert post_text("One. Two? Three! Version 2.1 is out.") == (
        "One.\n\nTwo?\n\nThree!\n\nVersion 2.1 is out."
    )


def test_post_text_does_not_double_the_punctuation() -> None:
    assert post_text("Is this the end? No.") == "Is this the end?\n\nNo."
    assert post_text(" A  summary ") == "A summary."


def test_explainer_text_reads_like_the_page_from_the_gist_to_the_terms() -> None:
    text = explainer_text("What a LoRA adapter is", _content())
    assert text == (
        "What a LoRA adapter is.\n\nLoRA lets you tune a model on one GPU.\n\n"
        "It ships today.\n\nIt trains a small adapter.\n\nSay you answer tickets.\n\n"
        "Today you write each reply.\n\nWith LoRA, a model drafts them.\n\n"
        "It makes custom models affordable.\n\nLoad the base model first.\n\n"
        "Adapters are small files.\n\nLoRA: a way to tune a model cheaply."
    )


def test_explainer_text_reads_the_post_in_full_and_any_background_where_the_page_does() -> None:
    content = _content(
        details=["The adapter is tiny. It loads fast", "It works with any base model."],
        background=["Tuning teaches a model a narrower task."],
    )
    text = explainer_text("T", content)
    assert (
        "It ships today.\n\nThe adapter is tiny.\n\nIt loads fast.\n\n"
        "It works with any base model.\n\nIt trains a small adapter.\n\n"
        "Tuning teaches a model a narrower task.\n\nSay you answer tickets."
    ) in text


def test_explainer_text_without_terms_ends_with_the_key_points() -> None:
    assert explainer_text("T", _content(terms=[])).endswith("Adapters are small files.")


# A Malaysian voice model reads raw code-like words as Malay-sounding gibberish
# ("v2.21.0" came back as "tungtung tungtong"), so they are rewritten for speech first.


def test_package_names_and_versions_are_read_as_words() -> None:
    assert spoken("anthropic-sdk-python v2.21.0") == (
        "anthropic sdk python version two point twenty-one point zero"
    )
    assert spoken("crewAI 1.15.52 adds") == "crewAI one point fifteen point fifty-two adds"
    assert spoken("unsloth DeepSeek-V4.1-Flash-1214") == (
        "unsloth DeepSeek V four point one Flash 1214"
    )
    assert spoken("upgrade to v2") == "upgrade to version two"
    assert spoken("langgraph-prebuilt==1.2.0") == (
        "langgraph prebuilt version one point two point zero"
    )


def test_code_marks_and_joiners_are_dropped() -> None:
    assert spoken("deprecates generic `id` fields") == "deprecates generic id fields"
    assert spoken("a **real-time** model in unslothai/unsloth") == (
        "a real time model in unslothai unsloth"
    )
    assert spoken("create interaction_sim.py") == "create interaction sim.py"


def test_ordinary_numbers_and_dates_are_left_to_the_voice() -> None:
    # These were read correctly in English; rewriting them would only risk mistakes.
    assert spoken("about 410 billion, up from 276 billion") == (
        "about 410 billion, up from 276 billion"
    )
    assert spoken("GPT-3.5 costs $1.50 on 2026-12-18") == "GPT 3.5 costs $1.50 on 2026-12-18"


def test_big_version_parts_stay_as_digits() -> None:
    assert spoken("v1.2026.0") == "version one point 2026 point zero"


def test_post_text_is_speakable() -> None:
    assert post_text("anthropic-sdk-python v2.21.0 adds `id` fields.") == (
        "anthropic sdk python version two point twenty-one point zero adds id fields."
    )
