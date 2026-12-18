"""Hugging Face: the models trending right now. The model card is the text and the docs."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from app.core.config import get_settings
from app.modules.learn.sources import http
from app.modules.learn.sources.base import LearnSourceError, RawPost
from app.modules.learn.sources.feeds import parse_date

API = "https://huggingface.co/api/models"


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
                links=((card, "Model card"),),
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
