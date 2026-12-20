"""The chat model's tools: search the web, read a page. One `Toolbox` per answer.

The post is source 1; each page read becomes the next numbered source, which the answer
cites as [n]. Search results are leads, never sources: only pages actually read are.
Limits per question: `MAX_SEARCHES` searches and `MAX_READS` page reads (a failed read
counts); past a limit the model is told to answer with what it has.
"""

from __future__ import annotations

import json
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from app.ai.stream import ToolCall
from app.core.config import get_settings
from app.modules.learn.chat import search as chat_search
from app.modules.learn.models import LearnPost
from app.modules.learn.reader import get_reader
from app.modules.learn.text import canonical_url, hostname

MAX_SEARCHES, MAX_READS, MAX_TURNS = 3, 4, 8

LIMIT_REACHED = "Limit reached: answer now with what you have."
SEARCH_USED_UP = (
    "Web search is used up for now. Answer from the post and the pages you have read, "
    "and say that web search is used up."
)
UNREADABLE = "Couldn't read this page."
NOT_A_WEB_PAGE = "Only web pages (http or https) can be read."
UNKNOWN_TOOL = "Unknown tool."
BAD_ARGUMENTS = "The arguments weren't valid JSON."

TOOLS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "search_web",
            "description": (
                "Search the web when the post doesn't answer the question. Use words about "
                "the topic only, never about the person. Returns titles, links and snippets; "
                "read a page before citing it."
            ),
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string", "description": "What to search for"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "read_page",
            "description": "Read a web page's text, to answer from it and cite it.",
            "parameters": {
                "type": "object",
                "properties": {"url": {"type": "string", "description": "The page's link"}},
                "required": ["url"],
            },
        },
    },
]

StepSink = Callable[[str, str, bool], Awaitable[None]]


@dataclass(frozen=True)
class Source:
    number: int
    name: str
    url: str


def _argument(call: ToolCall, name: str) -> str | None:
    try:
        arguments = json.loads(call.arguments or "{}")
    except ValueError:
        return None
    value = arguments.get(name) if isinstance(arguments, dict) else None
    return value.strip() if isinstance(value, str) and value.strip() else None


@dataclass
class Toolbox:
    post: LearnPost
    now: datetime
    on_step: StepSink
    searches: int = 0
    reads: int = 0
    sources: list[Source] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.sources = [Source(1, self.post.source_name, self.post.url)]

    async def run(self, call: ToolCall) -> str:
        if call.name not in {"search_web", "read_page"}:
            return UNKNOWN_TOOL
        value = _argument(call, "query" if call.name == "search_web" else "url")
        if value is None:
            return BAD_ARGUMENTS
        if call.name == "search_web":
            return await self._search(value)
        return await self._read(value)

    async def _search(self, query: str) -> str:
        if self.searches >= MAX_SEARCHES:
            return LIMIT_REACHED
        self.searches += 1
        await self.on_step("search", query, False)
        results = await chat_search.search(query, self.now)
        await self.on_step("search", query, True)
        if results is None:
            return SEARCH_USED_UP
        if not results:
            return f'No results for "{query}".'
        lines = [f'Results for "{query}" (leads to read, not sources):']
        for n, result in enumerate(results, start=1):
            lines.append(f"{n}. {result.title}\n   {result.url}\n   {result.snippet}")
        return "\n".join(lines)

    def _known(self, url: str) -> Source | None:
        wanted = canonical_url(url)
        return next((s for s in self.sources if canonical_url(s.url) == wanted), None)

    async def _read(self, url: str) -> str:
        if not url.startswith(("https://", "http://")):
            return NOT_A_WEB_PAGE
        known = self._known(url)
        if known is not None and known.number == 1:
            return "Source [1] is the post itself; its text is above."
        if known is not None:
            return f"Source [{known.number}]: {known.name} ({known.url}) was read already."
        if self.reads >= MAX_READS:
            return LIMIT_REACHED
        self.reads += 1
        name = hostname(url)
        await self.on_step("read", name, False)
        article = await get_reader().read(url)
        await self.on_step("read", name, True)
        if article is None or not article.text.strip():
            return UNREADABLE
        source = Source(len(self.sources) + 1, name, url)
        self.sources = [*self.sources, source]
        text = article.text[: get_settings().learn_chat_page_chars]
        return f"Source [{source.number}]: {name} ({url})\n\n{text}"
