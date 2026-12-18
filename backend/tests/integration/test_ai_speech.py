"""Text to speech: the ILMU client and the fake."""

from __future__ import annotations

import json
import uuid
from typing import Any

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncConnection
from tenacity import wait_none

from app.ai.client import IlmuClient
from app.ai.fake import FakeAIClient
from app.ai.models import AiRun
from app.core.config import get_settings
from app.core.db import session_scope
from app.core.errors import UpstreamError


@pytest.fixture(autouse=True)
def _isolated(connection: AsyncConnection) -> None:
    """Metering writes to the rolled-back test transaction."""


def _client(handler: Any, *, key: str = "test-key") -> IlmuClient:
    client = IlmuClient()
    client.settings = get_settings().model_copy(update={"llm_api_key": key})
    client._http = httpx.AsyncClient(
        transport=httpx.MockTransport(handler), base_url="https://ilmu.test/v1"
    )
    return client


async def test_speech_posts_to_the_audio_route_and_returns_the_bytes() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, content=b"ID3mp3", headers={"content-type": "audio/mpeg"})

    client = _client(handler)
    data = await client.speech(
        "Hello there.", voice="marin", speed=0.85, purpose="learn.audio", user_id=None
    )
    assert data == b"ID3mp3"
    assert seen[0].url.path == "/v1/audio/speech"
    assert json.loads(seen[0].content) == {
        "model": "ilmu-tts-v2.1",
        "input": "Hello there.",
        "voice": "marin",
        "speed": 0.85,
    }
    async with session_scope() as db:
        run = (await db.execute(select(AiRun))).scalar_one()
    assert (run.purpose, run.prompt_tokens, run.completion_tokens, run.status) == (
        "learn.audio",
        0,
        0,
        "ok",
    )
    await client.aclose()


async def test_speech_retries_a_busy_service(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("app.ai.client.wait_exponential_jitter", lambda **_: wait_none())
    answers = [httpx.Response(503), httpx.Response(200, content=b"mp3")]
    client = _client(lambda request: answers.pop(0))
    assert await client.speech("Hi.", voice="marin", purpose="learn.audio", user_id=None) == b"mp3"
    assert answers == []
    await client.aclose()


async def test_speech_failure_is_a_plain_error_and_is_metered() -> None:
    client = _client(lambda request: httpx.Response(400, json={"error": "bad voice"}))
    with pytest.raises(UpstreamError) as caught:
        await client.speech("Hi.", voice="nope", purpose="learn.audio", user_id=uuid.uuid4())
    assert caught.value.message == "The AI service didn't answer. Please try again shortly."
    await client.aclose()


async def test_speech_that_comes_back_empty_is_an_error() -> None:
    client = _client(lambda request: httpx.Response(200, content=b""))
    with pytest.raises(UpstreamError):
        await client.speech("Hi.", voice="marin", purpose="learn.audio", user_id=None)
    await client.aclose()


async def test_speech_needs_a_key() -> None:
    client = _client(lambda request: httpx.Response(200, content=b"x"), key="")
    with pytest.raises(UpstreamError) as caught:
        await client.speech("Hi.", voice="marin", purpose="learn.audio", user_id=None)
    assert caught.value.code == "ai_not_configured"
    await client.aclose()


async def test_the_fake_speaks_deterministically_and_records_the_call() -> None:
    fake = FakeAIClient()
    first = await fake.speech("Hello.", voice="marin", purpose="learn.audio", user_id=None)
    again = await fake.speech("Hello.", voice="marin", purpose="learn.audio", user_id=None)
    other = await fake.speech("Bye.", voice="marin", purpose="learn.audio", user_id=None)
    assert first == again != other
    assert [c.kind for c in fake.calls] == ["speech"] * 3
    assert fake.calls[0].messages == [{"input": "Hello.", "voice": "marin", "speed": 1.0}]
