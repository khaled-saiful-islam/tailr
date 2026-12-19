"""Hugging Face: the models trending right now, and the community's top daily papers.

* Trending models: the model card is the text and the docs.
* Daily Papers (`/api/daily_papers`, checked 2026-12-19): the papers researchers upvote
  most, at least `PAPER_MIN_UPVOTES`, best first. Each is the arXiv paper itself, with its
  Hugging Face page listed as another source. Like arXiv's own feed, papers are
  `source_kind="arxiv"`: shown only to people who build with AI.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from app.core.config import get_settings
from app.modules.learn.sources import http
from app.modules.learn.sources.base import LearnSourceError, RawPost
from app.modules.learn.sources.feeds import parse_date
from app.modules.learn.text import bounded

API = "https://huggingface.co/api/models"
PAPERS_API = "https://huggingface.co/api/daily_papers"
PAPERS_ASKED = 100
PAPER_MIN_UPVOTES = 10
ABSTRACT_CHARS = 6_000


def _kind(tag: str | None) -> str:
    return (tag or "").replace("-", " ").strip()


def parse_models(models: Any) -> list[RawPost]:
    if not isinstance(models, list):
        raise LearnSourceError("unexpected answer for trending models")
    posts = []
    for model in models:
        if not isinstance(model, dict) or model.get("private"):
            continue
        model_id = str(model.get("id") or model.get("modelId") or "").strip()
        if "/" not in model_id:
            continue
        kind = _kind(model.get("pipeline_tag"))
        title = f"{model_id}: a trending {kind} model" if kind else f"{model_id}: a trending model"
        card = f"https://huggingface.co/{model_id}/raw/main/README.md"
        posts.append(
            RawPost(
                url=f"https://huggingface.co/{model_id}",
                title=title[:300],
                source_key="hf",
                source_name="Hugging Face",
                source_kind="hf",
                official=True,
                published_at=parse_date(model.get("createdAt")),
                excerpt=f"{int(model.get('likes') or 0)} likes, "
                f"{int(model.get('downloads') or 0)} downloads.",
                text_url=card,
                hint_groups=("data_ai",),
            )
        )
    return posts


class HuggingFaceSource:
    key = "hf"
    label = "Hugging Face trending"

    async def fetch(self, now: datetime) -> list[RawPost]:
        data = await http.get_json(
            API, params={"sort": "trendingScore", "limit": get_settings().learn_hf_max}
        )
        return parse_models(data)


def _paper(entry: Any) -> tuple[int, RawPost] | None:
    paper = entry.get("paper") if isinstance(entry, dict) else None
    if not isinstance(paper, dict):
        return None
    paper_id = str(paper.get("id") or "").strip()
    title = " ".join(str(paper.get("title") or entry.get("title") or "").split())
    if not paper_id or not title:
        return None
    upvotes = int(paper.get("upvotes") or 0)
    post = RawPost(
        url=f"https://arxiv.org/abs/{paper_id}",
        title=title[:300],
        source_key="hf_papers",
        source_name="arXiv",
        source_kind="arxiv",
        official=True,
        published_at=parse_date(paper.get("submittedOnDailyAt") or entry.get("publishedAt")),
        excerpt=f"{upvotes} upvotes on Hugging Face Papers.",
        text=bounded(str(paper.get("summary") or entry.get("summary") or ""), ABSTRACT_CHARS)
        or None,
        hint_groups=("data_ai",),
        extra_sources=(("Hugging Face Papers", f"https://huggingface.co/papers/{paper_id}"),),
    )
    return upvotes, post


def parse_papers(data: Any, *, limit: int, min_upvotes: int) -> list[RawPost]:
    """The most upvoted daily papers, best first."""
    if not isinstance(data, list):
        raise LearnSourceError("unexpected answer for daily papers")
    voted = [found for entry in data if (found := _paper(entry)) and found[0] >= min_upvotes]
    voted.sort(key=lambda found: found[0], reverse=True)
    return [post for _, post in voted[:limit]]


class HuggingFacePapersSource:
    key = "hf_papers"
    label = "Hugging Face Daily Papers"

    async def fetch(self, now: datetime) -> list[RawPost]:
        data = await http.get_json(PAPERS_API, params={"limit": PAPERS_ASKED})
        return parse_papers(
            data, limit=get_settings().learn_hf_papers_max, min_upvotes=PAPER_MIN_UPVOTES
        )
