"""Ranking, the "why" lines, settings guesses and the schedule: pure functions."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from app.modules.learn.professions import (
    BY_KEY,
    FALLBACK,
    GROUPS,
    STUDENTS,
    is_technical,
    label_for,
    match_title,
)
from app.modules.learn.profile_map import background, guess_depth, keyword_guess
from app.modules.learn.ranking import Candidate, Reader, pick, score
from app.modules.learn.schedule import next_edition_at
from app.modules.learn.why import article, demand, picked_for, why_line, why_lines
from app.modules.profile.document import draft_to_document
from app.modules.radar.settings import RadarSettings
from tests.factories import sample_draft

NOW = datetime(2026, 12, 16, 9, 0, tzinfo=UTC)


def _post(**changes: Any) -> Candidate:
    values: dict[str, Any] = {
        "post_id": uuid.uuid4(),
        "title": "A post",
        "text": "a post about prompts",
        "label": "worth_learning",
        "source_key": "feed:a",
        "source_kind": "feed",
        "groups": ("nursing",),
        "for_everyone": False,
        "depth": "using",
        "big_score": 40,
        "topics": (),
        "found_at": NOW - timedelta(hours=2),
    }
    return Candidate(**{**values, **changes})


NURSE = Reader(groups=("nursing", "healthcare_admin"), depth="using", topics=("Excel",))


def test_professions_cover_about_forty_fields() -> None:
    assert 40 <= len(GROUPS) <= 50
    assert len(BY_KEY) == len(GROUPS)
    assert FALLBACK in BY_KEY
    assert STUDENTS in BY_KEY
    assert all(group.searches for group in GROUPS)
    assert match_title("Senior Staff Nurse (ICU)") == "nursing"
    assert match_title("Machine Learning Engineer") == "data_ai"
    assert match_title("Zookeeper") is None
    assert match_title(None) is None
    assert label_for("nursing") == BY_KEY["nursing"].label
    assert label_for("nope") == "nope"
    assert is_technical(["software_engineering"])
    assert not is_technical(["nursing", "nope"])


def test_score_prefers_the_persons_own_field_depth_and_topics() -> None:
    own = score(_post(), NURSE, NOW)
    second = score(_post(groups=("healthcare_admin",)), NURSE, NOW)
    everyone = score(_post(groups=(), for_everyone=True), NURSE, NOW)
    topic = score(_post(groups=(), text="new excel copilot features"), NURSE, NOW)
    assert own
    assert second
    assert everyone
    assert topic
    assert own.group_rank == 0
    assert second.group_rank == 1
    assert own.score > second.score > everyone.score
    assert topic.topic == "Excel"
    # Not for this person at all: another field, nothing they follow.
    assert score(_post(groups=("legal",)), NURSE, NOW) is None
    # Research papers only for people who build with AI.
    assert score(_post(source_kind="arxiv"), NURSE, NOW) is None
    builder = Reader(groups=("nursing",), depth="building", topics=())
    assert score(_post(source_kind="arxiv"), builder, NOW) is not None


def test_score_uses_similarity_demand_freshness_and_not_for_me() -> None:
    base = score(_post(), NURSE, NOW)
    close = score(_post(similarity=0.8), NURSE, NOW)
    old = score(_post(found_at=NOW - timedelta(days=6)), NURSE, NOW)
    disliked = score(_post(not_for_me_similarity=0.95), NURSE, NOW)
    wrong_depth = score(_post(depth="building"), Reader(("nursing",), "new", ()), NOW)
    assert base
    assert close
    assert old
    assert disliked
    assert wrong_depth
    assert close.score > base.score > old.score
    assert disliked.score < base.score - 0.3
    assert wrong_depth.score < base.score

    wanted = Reader(("nursing",), "using", (), demand=demand([["Power BI"]] * 4))
    demanded = score(
        _post(groups=(), title="Power BI Copilot is here", text="power bi copilot is here"),
        wanted,
        NOW,
    )
    assert demanded
    assert demanded.skill == "Power BI"
    assert demanded.skill_jobs == 4


def test_a_skill_counts_only_when_the_post_is_about_it() -> None:
    """A passing mention ("install with Python") says nothing about why a post is for you."""
    wanted = Reader(("data_ai",), "building", (), demand=demand([["Python", "LangGraph"]] * 9))
    in_passing = score(
        _post(
            groups=("data_ai",),
            title="Agent evals become standard",
            text="agent evals become standard. install it with python and run",
        ),
        wanted,
        NOW,
    )
    assert in_passing
    assert in_passing.skill is None

    tagged = score(_post(groups=("data_ai",), topics=("LangGraph",)), wanted, NOW)
    assert tagged
    assert tagged.skill == "LangGraph"


def test_a_later_post_gives_its_next_unused_reason() -> None:
    """Posts that all mention Python still each say something of their own."""
    groups = ("data_ai",)
    reader = Reader(groups, "building", ("Python", "RAG", "PyTorch"))
    posts = [
        _post(groups=groups, topics=("Python", "RAG")),
        _post(groups=groups, topics=("Python", "RAG")),
        _post(groups=groups, topics=("PyTorch", "Python")),
        _post(groups=groups, topics=("Python",)),
    ]
    items = [score(post, reader, NOW) for post in posts]
    assert all(items)
    assert why_lines([i for i in items if i], groups) == [
        "Because you follow Python",
        "Because you follow RAG",
        "Because you follow PyTorch",
        "Picked for people in data science and AI",
    ]


def test_a_field_is_given_as_the_reason_once_per_edition() -> None:
    """The page already says who the edition is for; saying the field on every row is noise."""
    groups = ("nursing", "healthcare_admin")
    first = score(_post(), NURSE, NOW)
    second_field = score(_post(groups=("healthcare_admin",)), NURSE, NOW)
    assert first
    assert second_field
    assert why_lines([first, first, second_field, second_field], groups) == [
        "Picked for people in nursing",
        "",
        "Picked for people in healthcare administration",
        "",
    ]


def test_an_edition_never_gives_the_same_reason_twice() -> None:
    from dataclasses import replace

    groups = ("data_ai",)
    reader = Reader(groups, "building", ("RAG",))
    base = score(_post(groups=groups), reader, NOW)
    assert base is not None
    first = replace(base, skill="Python", skill_jobs=11)
    second = replace(base, skill="Python", skill_jobs=11, topic="RAG")
    third = replace(base, skill="Python", skill_jobs=11, topic="RAG")
    assert why_lines([first, second, third], groups) == [
        "11 of the jobs you want ask for Python",
        "Because you follow RAG",
        "Picked for people in data science and AI",
    ]


def test_pick_keeps_the_bar_and_mixes_sources() -> None:
    posts = [_post(source_key="feed:busy", big_score=90) for _ in range(5)]
    posts += [_post(source_key="feed:other"), _post(groups=("legal",))]
    chosen = pick(posts, NURSE, NOW, limit=10)
    keys = [c.candidate.source_key for c in chosen]
    assert keys.count("feed:busy") == 3
    assert keys.count("feed:other") == 1
    assert pick(posts, NURSE, NOW, limit=2) == chosen[:2]
    assert pick(posts, NURSE, NOW, limit=10, bar=0.99) == []


def test_why_lines_prefer_job_demand() -> None:
    groups = ("nursing", "healthcare_admin")
    item = score(_post(), NURSE, NOW)
    assert item is not None
    assert why_line(item, groups) == "Picked for people in nursing"
    from dataclasses import replace

    assert why_line(replace(item, skill="SQL", skill_jobs=7), groups) == (
        "7 of the jobs you want ask for SQL"
    )
    assert why_line(replace(item, skill="SQL", skill_jobs=1), groups) == (
        "Picked for people in nursing"
    )
    assert why_line(replace(item, topic="Excel"), groups) == "Because you follow Excel"
    assert why_line(replace(item, group_rank=None, skill="SQL", skill_jobs=1), groups) == (
        "A job you want asks for SQL"
    )
    assert why_line(replace(item, group_rank=None), groups) == "Useful in almost any job"


def test_picked_for_reads_naturally() -> None:
    assert picked_for("Staff Nurse", ["nursing"], "using") == "a Staff Nurse who uses AI at work"
    assert picked_for("Engineer", [], "building") == "an Engineer who builds with AI"
    assert picked_for(None, ["hr"], "new").startswith("someone in HR")
    assert picked_for(None, [], "x") == "someone in any field who uses AI at work"
    assert article("HR manager") == "an"
    assert article("UX designer") == "a"
    assert article("university lecturer") == "a"
    assert article("") == "a"
    counts = demand([["SQL", "Excel"], ["sql"], ["Excel", " "]])
    assert counts[next(k for k in counts if counts[k][1] == "SQL")][0] == 2


def test_settings_are_guessed_from_the_cv_and_search() -> None:
    document = draft_to_document(sample_draft())
    radar = RadarSettings(roles=["Data Scientist"])
    guess = keyword_guess(background(document, radar))
    assert guess.groups == ["data_ai"]  # wanted job first; the current one is the same field
    assert guess.depth == "building"
    assert "Data Scientist" in guess.topics
    assert len(guess.topics) <= 20

    nurse = keyword_guess(background(None, RadarSettings(roles=["Staff Nurse"])))
    assert nurse.groups == ["nursing"]
    assert nurse.depth == "new"
    assert keyword_guess(background(None, None)).groups == [STUDENTS]
    info = background(None, RadarSettings(roles=["Accountant"]))
    assert guess_depth(info, ["software_engineering"]) == "using"
    assert not background(None, None).eligible


def test_next_edition_follows_the_job_update_or_seven_oclock() -> None:
    kl = "Asia/Kuala_Lumpur"
    at = next_edition_at(None, kl, datetime(2026, 12, 16, 0, 30, tzinfo=UTC))  # 08:30 in KL
    assert at == datetime(2026, 12, 16, 23, 0, tzinfo=UTC)  # 07:00 tomorrow in KL
    early = next_edition_at(None, kl, datetime(2026, 12, 15, 22, 0, tzinfo=UTC))  # 06:00
    assert early == datetime(2026, 12, 15, 23, 0, tzinfo=UTC)
    radar = RadarSettings(roles=["Nurse"], brief_time="06:30")
    assert next_edition_at(radar, kl, datetime(2026, 12, 15, 22, 0, tzinfo=UTC)) == datetime(
        2026, 12, 15, 22, 30, tzinfo=UTC
    )
    paused = RadarSettings(roles=["Nurse"], brief_time="06:30", paused=True)
    assert next_edition_at(paused, kl, datetime(2026, 12, 15, 22, 0, tzinfo=UTC)) == early
