"""The chat's two tools: search the web and read a page, within each question's limits."""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from datetime import UTC, datetime

import pytest

from app.ai.stream import ToolCall
from app.core.config import get_settings
from app.modules.learn.chat import search as chat_search
from app.modules.learn.chat.tools import (
    MAX_READS,
    MAX_SEARCHES,
    TOOLS,
    Source,
    Toolbox,
)
from app.modules.learn.models import LearnPost
from app.modules.learn.reader import Article, set_reader
from tests.integration.test_learn import FakeWeb

NOW = datetime(2026, 12, 20, 9, 0, tzinfo=UTC)
POST_URL = "https://observer.co.uk/news/new-mistral-models"
NANO = "https://mistral.ai/news/nano"
LIMIT = "Limit reached: answer now with what you have."


def _post() -> LearnPost:
    return LearnPost(
        id=uuid.uuid4(), url=POST_URL, title="New Mistral models", source_name="The Observer"
    )


class Steps:
    def __init__(self) -> None:
        self.seen: list[tuple[str, str, bool]] = []

    async def __call__(self, kind: str, label: str, done: bool) -> None:
        self.seen.append((kind, label, done))


def _search(query: str) -> ToolCall:
    return ToolCall("c", "search_web", f'{{"query": "{query}"}}')


def _read(url: str) -> ToolCall:
    return ToolCall("c", "read_page", f'{{"url": "{url}"}}')


@pytest.fixture
def web() -> Iterator[FakeWeb]:
    fake = FakeWeb()
    fake.pages[NANO] = Article(text="Nano runs on a laptop. " * 2000)
    set_reader(fake)
    yield fake
    set_reader(None)


@pytest.fixture
def searches(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    asked: list[str] = []

    async def search(query: str, now: datetime) -> list[chat_search.Result]:
        asked.append(query)
        return [chat_search.Result("Mistral 5 Nano", NANO, "Small enough for a laptop.")]

    monkeypatch.setattr(chat_search, "search", search)
    return asked


def test_the_tools_are_search_and_read() -> None:
    names = [tool["function"]["name"] for tool in TOOLS]
    assert names == ["search_web", "read_page"]
    assert "never about the person" in TOOLS[0]["function"]["description"]


async def test_search_lists_results_and_reports_a_step(searches: list[str]) -> None:
    steps = Steps()
    box = Toolbox(_post(), NOW, steps)
    reply = await box.run(_search("Mistral 5 Nano hardware"))
    assert searches == ["Mistral 5 Nano hardware"]
    assert steps.seen == [
        ("search", "Mistral 5 Nano hardware", False),
        ("search", "Mistral 5 Nano hardware", True),
    ]
    assert "1. Mistral 5 Nano" in reply
    assert NANO in reply
    assert "Small enough for a laptop." in reply
    assert box.searches == 1


async def test_a_fourth_search_is_refused(searches: list[str]) -> None:
    box = Toolbox(_post(), NOW, Steps())
    for n in range(MAX_SEARCHES):
        await box.run(_search(f"query {n}"))
    assert await box.run(_search("one more")) == LIMIT
    assert len(searches) == MAX_SEARCHES


async def test_reading_a_page_makes_it_a_numbered_source(web: FakeWeb) -> None:
    steps = Steps()
    box = Toolbox(_post(), NOW, steps)
    reply = await box.run(_read(NANO))
    assert box.sources == [Source(1, "The Observer", POST_URL), Source(2, "mistral.ai", NANO)]
    assert reply.startswith(f"Source [2]: mistral.ai ({NANO})")
    assert len(reply) < get_settings().learn_chat_page_chars + 200
    assert steps.seen == [("read", "mistral.ai", False), ("read", "mistral.ai", True)]


async def test_the_same_page_twice_keeps_its_number(web: FakeWeb) -> None:
    box = Toolbox(_post(), NOW, Steps())
    await box.run(_read(NANO))
    again = await box.run(_read(NANO))
    assert again.startswith("Source [2]:")
    assert box.reads == 1
    assert len(box.sources) == 2


async def test_reading_the_post_points_back_to_it(web: FakeWeb) -> None:
    box = Toolbox(_post(), NOW, Steps())
    reply = await box.run(_read(POST_URL))
    assert reply.startswith("Source [1] is the post")
    assert box.reads == 0
    assert web.asked == []


async def test_a_fifth_read_is_refused(web: FakeWeb) -> None:
    box = Toolbox(_post(), NOW, Steps())
    for n in range(MAX_READS):
        await box.run(_read(f"https://example.com/{n}"))
    assert await box.run(_read(NANO)) == LIMIT
    assert NANO not in web.asked


async def test_an_unreadable_page_and_a_non_web_link(web: FakeWeb) -> None:
    box = Toolbox(_post(), NOW, Steps())
    assert await box.run(_read("https://example.com/gone")) == "Couldn't read this page."
    assert await box.run(_read("ftp://x")) == "Only web pages (http or https) can be read."
    assert len(box.sources) == 1


async def test_web_search_used_up(monkeypatch: pytest.MonkeyPatch) -> None:
    async def used_up(query: str, now: datetime) -> None:
        return None

    monkeypatch.setattr(chat_search, "search", used_up)
    reply = await Toolbox(_post(), NOW, Steps()).run(_search("x"))
    assert reply == (
        "Web search is used up for now. Answer from the post and the pages you have read, "
        "and say that web search is used up."
    )


async def test_bad_arguments_and_unknown_tools_get_a_plain_reply() -> None:
    box = Toolbox(_post(), NOW, Steps())
    assert await box.run(ToolCall("c", "search_web", "{not json")) == (
        "The arguments weren't valid JSON."
    )
    assert await box.run(ToolCall("c", "search_web", "{}")) == "The arguments weren't valid JSON."
    assert await box.run(ToolCall("c", "delete_all", "{}")) == "Unknown tool."
