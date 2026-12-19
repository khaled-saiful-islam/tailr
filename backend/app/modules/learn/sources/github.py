"""GitHub releases for a curated list of AI tools people use and build with.

A release's notes are its text, and the repository's README is the official quickstart a
lab may cite. Drafts and pre-releases are skipped.
"""

from __future__ import annotations

import asyncio
import re
from datetime import datetime
from typing import Any

from app.core.config import get_settings
from app.modules.learn.sources import http
from app.modules.learn.sources.base import LearnSourceError, RawPost
from app.modules.learn.sources.feeds import parse_date
from app.modules.learn.text import bounded

API = "https://api.github.com"
CONCURRENCY = 4
NOTES_CHARS = 8_000

REPOS: tuple[str, ...] = (
    "ollama/ollama",
    "openai/openai-python",
    "openai/codex",
    "anthropics/anthropic-sdk-python",
    "anthropics/claude-code",
    "google-gemini/gemini-cli",
    "langchain-ai/langchain",
    "langchain-ai/langgraph",
    "run-llama/llama_index",
    "huggingface/transformers",
    "vllm-project/vllm",
    "ggml-org/llama.cpp",
    "pydantic/pydantic-ai",
    "crewAIInc/crewAI",
    "microsoft/autogen",
    "open-webui/open-webui",
    "n8n-io/n8n",
    "langflow-ai/langflow",
    "microsoft/markitdown",
    "modelcontextprotocol/python-sdk",
    "mlflow/mlflow",
    "unslothai/unsloth",
)

DEV_GROUPS = ("software_engineering", "data_ai")
_VERSION = re.compile(r"(?<![\w.])v?(\d+)\.(\d+)\.(\d+)(?![\w.])")
_BUILD = re.compile(r"(?<![\w.])b\d{3,}$")  # llama.cpp names every build "b7445"


def is_patch_release(title: str) -> bool:
    """A bug-fix release (1.2.3 with 3 > 0) or a numbered build: rarely news on its own."""
    title = title.strip()
    if _BUILD.search(title):
        return True
    found = _VERSION.search(title)
    return found is not None and int(found.group(3)) > 0


def parse_releases(repo: str, releases: Any) -> list[RawPost]:
    if not isinstance(releases, list):
        raise LearnSourceError("unexpected answer for releases")
    name = repo.split("/", 1)[1]
    posts = []
    for release in releases:
        if not isinstance(release, dict) or release.get("draft") or release.get("prerelease"):
            continue
        url = str(release.get("html_url") or "")
        tag = str(release.get("name") or release.get("tag_name") or "").strip()
        if not url or not tag:
            continue
        title = tag if name.casefold() in tag.casefold() else f"{name} {tag}"
        posts.append(
            RawPost(
                url=url,
                title=title[:300],
                source_key="github",
                source_name=f"GitHub · {repo}",
                source_kind="github",
                official=True,
                published_at=parse_date(release.get("published_at")),
                text=bounded(str(release.get("body") or ""), NOTES_CHARS) or None,
                hint_groups=DEV_GROUPS,
            )
        )
    return posts


class GitHubReleasesSource:
    key = "github"
    label = "GitHub releases"

    def __init__(self, repos: tuple[str, ...] = REPOS) -> None:
        self.repos = repos

    async def fetch(self, now: datetime) -> list[RawPost]:
        token = get_settings().github_token
        headers = {"Accept": "application/vnd.github+json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        gate = asyncio.Semaphore(CONCURRENCY)
        failures: list[str] = []

        async def one(repo: str) -> list[RawPost]:
            async with gate:
                try:
                    data = await http.get_json(
                        f"{API}/repos/{repo}/releases", params={"per_page": 3}, headers=headers
                    )
                    return parse_releases(repo, data)
                except LearnSourceError as error:
                    failures.append(f"{repo}: {error}")
                    return []

        batches = await asyncio.gather(*(one(repo) for repo in self.repos))
        if failures and len(failures) == len(self.repos):
            raise LearnSourceError("; ".join(failures[:3]))
        return [post for batch in batches for post in batch]
