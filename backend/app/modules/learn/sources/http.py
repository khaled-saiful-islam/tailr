"""Polite HTTP for Learn's sources: an honest user agent, short timeouts, bounded bodies.

Feeds and APIs here are fixed, curated addresses (not links people paste), so they use a
plain client. Articles found through them are read with `core.safe_http` instead
(`learn/reader.py`), which refuses private addresses.
"""

from __future__ import annotations

import json
from typing import Any

import httpx

from app.core.config import get_settings
from app.modules.learn.sources.base import LearnSourceError

MAX_BYTES = 6_000_000  # some newsletters ship every issue in full (about 3 MB)

_client: httpx.AsyncClient | None = None


def user_agent() -> str:
    return f"Tailr-Learn/1.0 (+{get_settings().public_web_url})"


def client() -> httpx.AsyncClient:
    global _client
    if _client is None:
        _client = httpx.AsyncClient(
            headers={"User-Agent": user_agent(), "Accept-Language": "en;q=0.9"},
            timeout=httpx.Timeout(25.0, connect=8.0),
            follow_redirects=True,
        )
    return _client


def set_client(new_client: httpx.AsyncClient | None) -> None:
    """Swap the client (tests use a mocked transport)."""
    global _client
    _client = new_client


async def get_bytes(
    url: str,
    *,
    params: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
    max_bytes: int = MAX_BYTES,
) -> bytes:
    try:
        async with client().stream("GET", url, params=params, headers=headers) as response:
            if response.status_code >= 400:
                code = response.status_code
                raise LearnSourceError(f"answered {code}", transient=code == 429 or code >= 500)
            body = bytearray()
            async for chunk in response.aiter_bytes():
                body.extend(chunk)
                if len(body) > max_bytes:
                    raise LearnSourceError("answer too large")
            return bytes(body)
    except httpx.HTTPError as error:
        raise LearnSourceError(f"network error: {type(error).__name__}", transient=True) from error


async def get_json(
    url: str,
    *,
    params: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
) -> Any:
    body = await get_bytes(
        url, params=params, headers={"Accept": "application/json", **(headers or {})}
    )
    try:
        return json.loads(body)
    except ValueError as error:
        raise LearnSourceError("answer was not JSON") from error
