"""Ranking, the "why" lines, settings guesses and the schedule: pure functions."""

from __future__ import annotations

import re
import time
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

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
from app.modules.learn.ranking import (
    HEART_FOR_ALL,
    NEUTRAL_HEART,
    WEIGHTS,
    Candidate,
    Reader,
    _mentions,
    pick,
    score,
)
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


def test_pick_never_takes_two_posts_of_one_story() -> None:
    launch = _post(source_key="feed:openai", heart=95)
    retold = _post(source_key="feed:sdtimes", heart=90)
    again = _post(source_key="feed:aimagazine", heart=85, label="just_released")
    other = _post(source_key="feed:other", heart=60)
    story = {launch.post_id, retold.post_id, again.post_id}
    twins = {post_id: frozenset(story - {post_id}) for post_id in story}

    chosen = pick([retold, again, launch, other], NURSE, NOW, limit=10, twins=twins)
    assert [c.candidate for c in chosen] == [launch, other]  # the best telling, once
    # Over its label's share, a twin held back for a thin day stays out too.
    released = [_post(source_key=f"feed:r{i}", label="just_released", heart=99) for i in range(2)]
    thin = pick([*released, again, launch], NURSE, NOW, limit=5, twins=twins)
    assert again not in [c.candidate for c in thin]
    assert launch in [c.candidate for c in thin]


def test_heart_is_the_main_weight_and_personal_fit_comes_second() -> None:
    central = score(
        _post(groups=("software_engineering",), for_everyone=True, heart=90), NURSE, NOW
    )
    own_minor = score(_post(heart=40), NURSE, NOW)
    own_central = score(_post(heart=90), NURSE, NOW)
    assert central
    assert own_minor
    assert own_central
    assert central.score > own_minor.score  # the big AI story leads
    assert own_central.score > central.score  # at the same heart, their own field wins
    assert WEIGHTS["heart"] == max(WEIGHTS.values())
    personal = ("group", "similarity", "topic", "demand", "depth", "big")
    assert sum(WEIGHTS[name] for name in personal) < 0.5
    assert abs(sum(WEIGHTS.values()) - 1.0) < 1e-9


def test_a_story_several_sites_tell_ranks_higher() -> None:
    alone = score(_post(heart=70), NURSE, NOW)
    covered = score(_post(heart=70, coverage=2), NURSE, NOW)
    everywhere = score(_post(heart=70, coverage=9), NURSE, NOW)
    assert alone
    assert covered
    assert everywhere
    assert alone.score < covered.score < everywhere.score
    assert everywhere.score - alone.score == pytest.approx(WEIGHTS["coverage"], abs=1e-3)


def test_a_post_central_to_ai_reaches_people_outside_its_fields() -> None:
    builders_only = {"groups": ("software_engineering",), "depth": "using"}
    assert score(_post(**builders_only, heart=HEART_FOR_ALL), NURSE, NOW) is not None
    assert score(_post(**builders_only, heart=HEART_FOR_ALL - 1), NURSE, NOW) is None
    # Not when it is two steps from their depth: a builder's deep dive for a beginner.
    beginner = Reader(("nursing",), "new", ())
    deep = _post(groups=("data_ai",), depth="building", heart=95)
    assert score(deep, beginner, NOW) is None


def test_a_post_assessed_before_heart_existed_counts_as_neutral() -> None:
    unknown = score(_post(heart=None), NURSE, NOW)
    neutral = score(_post(heart=NEUTRAL_HEART), NURSE, NOW)
    assert unknown
    assert neutral
    assert unknown.score == neutral.score


def test_pick_mixes_labels_but_fills_a_thin_day() -> None:
    released = [_post(source_key=f"feed:r{i}", label="just_released", heart=90) for i in range(10)]
    learning = [_post(source_key=f"feed:w{i}", label="worth_learning", heart=60) for i in range(3)]
    few = pick(released + learning, NURSE, NOW, limit=5)
    labels = [c.candidate.label for c in few]
    # Each label may fill 40% of five (two); the fifth goes to the best of the rest. Without
    # the mix, five releases would leave no room for anything worth learning.
    assert labels.count("worth_learning") == 2
    assert labels.count("just_released") == 3
    assert [c.score for c in few] == sorted((c.score for c in few), reverse=True)

    full = pick(released + learning, NURSE, NOW, limit=10)
    assert len(full) == 10  # nothing else to show: the capped label fills the rest
    assert [c.candidate.label for c in full].count("worth_learning") == 3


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


@pytest.mark.parametrize(
    ("text", "term", "found"),
    [
        ("evaluating rag pipelines", "RAG", True),
        ("dragging files around", "RAG", False),
        ("fragments, then rag", "RAG", True),  # the first match is inside a word
        ("rag", "RAG", True),
        ("why c++20 matters", "C++", False),
        ("why c++ matters", "C++", True),
        ("node.js, explained", "Node.js", True),
        ("nodexjs, explained", "Node.js", False),  # the dot is a dot
        ("my_python_tool", "Python", False),
        ("m\u00e9todos \u00e9tica ia", "\u00c9tica", True),
        ("po\u00e9tica", "\u00c9tica", False),
        ("learn go today", "Go", False),  # too short to look for
        ("anything", "", False),
    ],
)
def test_a_term_is_found_only_as_a_whole_word(text: str, term: str, found: bool) -> None:
    assert _mentions(text, term) is found
    key = term.casefold()
    if len(key) >= 3:  # the same answer a word-boundary pattern gives
        assert (re.search(rf"(?<!\w){re.escape(key)}(?!\w)", text) is not None) is found


def test_ranking_stays_quick_with_more_skills_than_python_remembers_patterns() -> None:
    # Production, 24 December 2026: past 512 wanted skills, a pattern per skill was compiled
    # again for every post. Ranking took 20 seconds, held up the worker until it lost the job
    # queue and died, and the edition never came. This takes a fraction of a second when it's
    # right and several seconds when it's wrong.
    skills = [[f"Skill number {n}" for n in range(1000)]]
    reader = Reader(("nursing",), "using", (), demand=demand(skills))
    title = "What changed this week in the tools people use to build with models"
    posts = [_post(title=f"{title}, part {n}") for n in range(400)]
    started = time.perf_counter()
    assert len(pick(posts, reader, NOW, limit=20)) == 3  # one source gives at most three
    assert time.perf_counter() - started < 2
