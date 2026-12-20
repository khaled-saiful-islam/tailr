"""One story, one post: the same-story rule and the keeper, on titles from the dev pool."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from app.modules.learn.stories import NEAR, STRONG, keeper_rank, names, same_story

NOW = datetime(2026, 12, 19, 9, 0, tzinfo=UTC)

OPENAI = "Introducing GPT\u20116.3 Astra"  # OpenAI's own title, with a non-breaking hyphen
SD_TIMES = "OpenAI Unveils GPT-6.3 Astra: A Faster, Smarter AI Partner for Complex Work"
AI_MAGAZINE = "OpenAI GPT-6.3 Astra: Persistent Mode and Cryptography"
AINEWS = "[AINews] GPT-6.3 Astra: OpenAI's 11th Birthday gift is smarter, 3x cheaper"
BLOG_GOOGLE = "Gemini Helium"
CNBC = "Google launches Gemini Helium AI model that can cut coding costs"
META = "Muse Glimmer 1.5: Pushing the Frontier of Local Agentic Models"
DEV_META = "Muse Glimmer 1.5"


def test_names_are_versions_and_uncommon_capitalised_words() -> None:
    assert names(OPENAI) == {"gpt6.3", "astra"}
    assert names(SD_TIMES) >= {"gpt6.3", "astra"}
    assert names("Gemini Live 1 and Gemini Live Duplex 1 now on AI Gateway") >= {
        "live1",
        "duplex1",
    }
    assert names(DEV_META) == {"glimmer", "glimmer1.5"}
    # One spelling per version: a space, a hyphen, no gap and a trailing ".0" all agree.
    assert "gpt6.3" in names("GPT 6.3 is here") & names("gpt6.3 benchmarks")
    assert "video2" in names("Muse Video 2.0 now available") & names("Muse Video 2 hits 30 sec")
    # A dash parts words; it doesn't join a version to the next word.
    assert "banana3" in names("I Tried Google\u2019s Nano Banana 3\u2014and AI\u2019s Editing Era")


def test_common_words_platforms_counts_and_money_are_not_names() -> None:
    assert names("Google launches new Gemini model for OpenAI and ChatGPT users") == set()
    assert names("Top 10 AI tools of the week") == set()
    assert names("Mistral raises $2 billion in 2026") == {"mistral"}
    assert names("the agents api") == set()  # nothing capitalised, no version
    assert names("Google Workspace gets Copilot-style GitHub agents") == set()


@pytest.mark.parametrize(
    ("similarity", "first", "second"),
    [
        (0.833, OPENAI, SD_TIMES),
        (0.810, SD_TIMES, AI_MAGAZINE),
        (0.798, AINEWS, SD_TIMES),
        (0.787, OPENAI, AI_MAGAZINE),
        (0.833, BLOG_GOOGLE, CNBC),
        (0.892, META, DEV_META),
        (STRONG, "States sue AI giants", "A wholly different headline"),
    ],
)
def test_the_same_story_from_two_sites(similarity: float, first: str, second: str) -> None:
    assert same_story(similarity, first, second, same_source=False)


@pytest.mark.parametrize(
    ("similarity", "first", "second", "same_source"),
    [
        # Close in meaning, but nothing distinctive shared: a roundup and a launch.
        (0.853, CNBC, "Foundation Friday: Google, OpenAI and Meta release new AI models", False),
        # Sharing only names that many stories carry.
        (0.785, "What is Gemini for Google Workspace?", "Gemini Helium in Google Workspace", False),
        # A site's own follow-ups are its own posts, unless near-verbatim.
        (
            0.856,
            "re:Invent 2026 recap: govern agent fleets with Bedrock AgentCore",
            "Understanding AI agent costs with Amazon Bedrock AgentCore",
            True,
        ),
        # A shared name, but not close enough in meaning.
        (NEAR - 0.001, SD_TIMES, AI_MAGAZINE, False),
    ],
)
def test_different_stories_stay_apart(
    similarity: float, first: str, second: str, same_source: bool
) -> None:
    assert not same_story(similarity, first, second, same_source=same_source)


# Measured on production (December 2026, 799 posts): a recap or a second report of a story
# that two sites name alike, a little under the old 0.78. The first was shown again the day
# after its story was read.
@pytest.mark.parametrize(
    ("similarity", "first", "second"),
    [
        (
            0.7799,
            "[AINews] Gemini Titanium: frontier blue/red team cybersecurity",
            "Advancing frontier cyber defense with Gemini Titanium",
        ),
        (
            0.7796,
            "OpenAI Skydive, Mistral 5 and All the Other AI Releases From This Week",
            "OpenAI's Skydive runs your computer by voice",
        ),
        (
            0.7671,
            "Prime Intellect releases INTELLECT-4, an open-weight recurrent model",
            "Prime Intellect Releases Open-Weight Intellect 4 Model",
        ),
        (0.7574, BLOG_GOOGLE, "Gemini Helium in GitHub Copilot"),
        (0.75, DEV_META, "Muse Glimmer 1.5 now available on AI Gateway"),
    ],
)
def test_a_story_told_a_little_less_alike_is_still_one_story(
    similarity: float, first: str, second: str
) -> None:
    assert same_story(similarity, first, second, same_source=False)


def test_under_the_near_floor_a_shared_name_is_not_enough() -> None:
    # Two different New York schools stories, just under the floor.
    assert not same_story(
        0.7499,
        "NYC schools roll out AI literacy classes as students lean on chatbots",
        "NYC Schools AI Moratorium: 600,000 Students, Grades 2-K to 12",
        same_source=False,
    )
    assert NEAR == 0.75


def test_a_site_telling_a_story_twice_near_verbatim_is_still_one_story() -> None:
    assert same_story(STRONG + 0.01, SD_TIMES, SD_TIMES, same_source=True)


def _rank(**changes: object) -> tuple[bool, int, bool, float]:
    values: dict[str, object] = {
        "official": False,
        "heart": 60,
        "shown": False,
        "found_at": NOW,
    }
    return keeper_rank(**{**values, **changes})  # type: ignore[arg-type]


def test_the_keeper_is_official_then_central_then_shown_then_older() -> None:
    assert _rank(official=True, heart=10) > _rank(heart=95, shown=True)
    assert _rank(heart=80) > _rank(heart=70, shown=True)
    assert _rank(shown=True) > _rank(found_at=NOW - timedelta(days=1))
    assert _rank(found_at=NOW - timedelta(hours=1)) > _rank()
    # A post not assessed yet has no heart: it keeps the story only by being official.
    assert _rank(heart=None) < _rank(heart=0)
    assert _rank(heart=None, official=True) > _rank(heart=100)
