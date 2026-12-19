"""The "AI heart" of a post: how the assessment keeps, drops and explains it."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

from app.ai.schema import strict_json_schema
from app.core.config import get_settings
from app.modules.learn import prompts
from app.modules.learn.ai_schemas import Assessment
from app.modules.learn.models import LearnPost, PostStatus
from app.modules.learn.process import apply, assess_message, heart_floor

NOW = datetime(2026, 12, 19, 6, 0, tzinfo=UTC)


def _post(**changes: Any) -> LearnPost:
    values: dict[str, Any] = {
        "canonical_url": "https://lab.dev/a",
        "url": "https://lab.dev/a",
        "title": "A post",
        "source_key": "feed:lab",
        "source_kind": "feed",
        "source_name": "Lab",
        "official": False,
        "published_at": NOW - timedelta(hours=3),
        "found_at": NOW - timedelta(hours=1),
        "other_sources": [],
        "status": PostStatus.PROCESSING,
    }
    return LearnPost(**{**values, **changes})


def _assessment(**changes: Any) -> Assessment:
    values: dict[str, Any] = {
        "learnable": True,
        "quality": "ok",
        "label": "just_released",
        "label_reason": "Out now.",
        "groups": ["data_ai"],
        "for_everyone": False,
        "depth": "using",
        "big_score": 60,
        "heart": 80,
        "topics": ["Agents"],
    }
    return Assessment(**{**values, **changes})


def test_heart_is_required_by_the_ai_schema() -> None:
    schema = strict_json_schema(Assessment)
    assert "heart" in schema["required"]
    assert schema["properties"]["heart"]["type"] == "integer"


def test_the_prompt_anchors_the_heart_rubric() -> None:
    text = prompts.ASSESS_SYSTEM
    assert "heart" in text
    for anchor in ("90-100", "75-89", "55-74", "30-54", "0-29"):
        assert anchor in text
    assert "patch" in text  # an SDK patch bump is the low anchor
    assert "AI in <industry>" in text


def test_a_central_post_is_kept_with_its_heart() -> None:
    post = _post()
    apply(post, _assessment(heart=140), NOW)
    assert post.status == PostStatus.READY
    assert post.heart == 100  # clamped
    assert post.drop_reason is None


def test_posts_below_the_heart_floor_are_dropped(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "learn_heart_floor", 50)
    monkeypatch.setattr(get_settings(), "learn_heart_floor_profession", 35)
    low = _post()
    apply(low, _assessment(heart=49), NOW)
    assert low.status == PostStatus.DROPPED
    assert low.drop_reason == "low_heart"
    assert low.heart == 49

    # A post for one non-tech field has a lower floor: concrete help for nurses is rarely
    # central to the AI world, yet it is what a nurse most needs.
    nursing = _post()
    apply(nursing, _assessment(heart=40, groups=["nursing"]), NOW)
    assert nursing.status == PostStatus.READY
    generic = _post()
    apply(generic, _assessment(heart=20, groups=["hospitality"]), NOW)
    assert generic.drop_reason == "low_heart"
    # For everyone, or also for builders: the main floor.
    everyone = _post()
    apply(everyone, _assessment(heart=40, groups=["nursing"], for_everyone=True), NOW)
    assert everyone.drop_reason == "low_heart"


def test_heart_floor_by_audience(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "learn_heart_floor", 50)
    monkeypatch.setattr(get_settings(), "learn_heart_floor_profession", 35)
    assert heart_floor(["data_ai"], for_everyone=False) == 50
    assert heart_floor(["nursing", "software_engineering"], for_everyone=False) == 50
    assert heart_floor(["nursing", "hr"], for_everyone=False) == 35
    assert heart_floor(["nursing"], for_everyone=True) == 50
    assert heart_floor([], for_everyone=False) == 50


def test_patch_releases_need_a_high_heart(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "learn_heart_patch_min", 75)
    patch = _post(source_kind="github", title="openai-python v3.73.1")
    apply(patch, _assessment(heart=60), NOW)
    assert patch.status == PostStatus.DROPPED
    assert patch.drop_reason == "patch_release"

    big_fix = _post(source_kind="github", title="claude-code v2.0.71")
    apply(big_fix, _assessment(heart=80), NOW)
    assert big_fix.status == PostStatus.READY

    minor = _post(source_kind="github", title="vllm v0.12.0")
    apply(minor, _assessment(heart=60), NOW)
    assert minor.status == PostStatus.READY
    # Only releases: a feed post titled like a version isn't one.
    feed = _post(title="Gemini 3.1.2 notes")
    apply(feed, _assessment(heart=60), NOW)
    assert feed.status == PostStatus.READY


def test_older_rules_still_come_first() -> None:
    post = _post()
    apply(post, _assessment(learnable=False, heart=10), NOW)
    assert post.drop_reason == "not_learnable"
    ad = _post()
    apply(ad, _assessment(quality="ad", heart=10), NOW)
    assert ad.drop_reason == "ad"


def test_the_assessment_sees_who_else_tells_the_story() -> None:
    post = _post(
        title="Gemini Helium",
        source_name="Google",
        other_sources=[
            {"name": "The Verge", "url": "https://theverge.com/x"},
            {"name": "Hacker News discussion", "url": "https://news.ycombinator.com/item?id=1"},
        ],
    )
    message = assess_message(post, "Body text.")
    assert message.startswith("Title: Gemini Helium\nSource: Google\n")
    assert "Also told by: The Verge, Hacker News discussion" in message
    assert message.endswith("\n\nBody text.")
    alone = assess_message(_post(), "Body.")
    assert "Also told by" not in alone
