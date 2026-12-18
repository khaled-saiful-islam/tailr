"""Official docs and quickstarts a lab is written from (and cites).

A lab may only use tools, commands and versions its sources show. Besides the post, it
reads up to two official pages: a repository README or model card the source named, or
doc-looking links on the post's own page (same site, a docs site, or GitHub).
"""

from __future__ import annotations

from dataclasses import dataclass

from app.modules.learn.models import LearnPost
from app.modules.learn.reader import get_reader
from app.modules.learn.text import hostname, is_doc_link

MAX_DOCS = 2
DOC_CHARS = 6_000
DOC_HOSTS = ("github.com", "raw.githubusercontent.com", "huggingface.co")


@dataclass(frozen=True)
class DocSource:
    name: str
    url: str
    text: str


def _registrable(host: str) -> str:
    parts = host.split(".")
    return ".".join(parts[-2:]) if len(parts) >= 2 else host


def candidate_links(post: LearnPost) -> list[dict[str, str]]:
    """Doc links worth reading for this post, best first."""
    home = _registrable(hostname(post.url))
    ranked: list[tuple[int, dict[str, str]]] = []
    for link in post.links or []:
        url = link.get("url", "")
        host = hostname(url)
        if not url.startswith("https://"):
            continue
        if url.endswith("README.md"):
            ranked.append((0, link))
        elif _registrable(host) == home and is_doc_link(url):
            ranked.append((1, link))
        elif host.endswith(DOC_HOSTS) and is_doc_link(url):
            ranked.append((2, link))
    ranked.sort(key=lambda pair: pair[0])
    seen: set[str] = set()
    out = []
    for _, link in ranked:
        if link["url"] not in seen:
            seen.add(link["url"])
            out.append(link)
    return out


async def find_docs(post: LearnPost) -> list[DocSource]:
    docs: list[DocSource] = []
    for link in candidate_links(post):
        url = link["url"]
        article = await get_reader().read(url, plain=url.endswith((".md", ".txt")))
        if article is None or len(article.text) < 200:
            continue
        name = link.get("text") or hostname(url)
        docs.append(
            DocSource(
                name=f"{name} ({hostname(url)})"[:120], url=url, text=article.text[:DOC_CHARS]
            )
        )
        if len(docs) >= MAX_DOCS:
            break
    return docs
