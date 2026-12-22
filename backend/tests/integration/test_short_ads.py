# ruff: noqa: F401, F811  (the fixtures of test_brief are reused by name)
"""Jobs whose site gives only a short text (Jooble): marked, and never a CV from a guess."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import httpx
import pytest

from app.ai.fake import FakeAIClient
from app.core.config import get_settings
from app.modules.sources import registry
from tests.fakes import FakeSource
from tests.integration.test_brief import _card, _ready, ai, emails

SHORT = "Join our team to build AI products for customers across Malaysia. " * 4
FULL_AD = "Build RAG with Python and Kubernetes for our support team. " * 8
FULL = "/api/v1/jobs/full-ad"


@pytest.fixture
def jooble(monkeypatch: pytest.MonkeyPatch) -> Iterator[FakeSource]:
    monkeypatch.setattr(get_settings(), "sources_enabled", ["linkedin", "jooble"])
    monkeypatch.setattr(get_settings(), "jooble_api_key", "test-key")
    linkedin = FakeSource("linkedin", [_card("linkedin", "1", "Senior AI Engineer", "Selat Pay")])
    fake = FakeSource(
        "jooble",
        [
            _card("jooble", "7", "AI Engineer", "Zamrud Labs", snippet=SHORT, short_ad=True),
            # The same job as LinkedIn's, with pay: the full ad still wins.
            _card(
                "jooble",
                "8",
                "Senior AI Engineer",
                "Selat Pay Sdn Bhd",
                snippet=SHORT,
                short_ad=True,
                salary_min=9000,
                salary_max=12000,
            ),
        ],
    )
    registry.override("linkedin", linkedin)
    registry.override("jooble", fake)
    yield fake
    registry.override("linkedin", None)
    registry.override("jooble", None)


async def _jobs(client: httpx.AsyncClient) -> dict[str, dict[str, Any]]:
    await _ready(client, sources=["jooble", "linkedin"])
    await client.post("/api/v1/briefs/run")
    items = (await client.get("/api/v1/matches")).json()["items"]
    return {item["job"]["company"]: item for item in items}


async def test_a_short_ad_is_marked_and_the_full_ad_wins(
    signed_in: httpx.AsyncClient,
    jooble: FakeSource,
    ai: FakeAIClient,
    emails: list[dict[str, str]],
) -> None:
    jobs = await _jobs(signed_in)
    assert set(jobs) == {"Selat Pay", "Zamrud Labs"}
    assert jobs["Selat Pay"]["job"]["source"] == "linkedin"
    assert jobs["Selat Pay"]["job"]["short_ad"] is False
    assert jobs["Zamrud Labs"]["job"]["short_ad"] is True
    detail = (await signed_in.get(f"/api/v1/matches/{jobs['Zamrud Labs']['id']}")).json()
    assert detail["description"].startswith("Join our team")
    assert "Short ad, rough match" in emails[0]["html"]
    assert "Short ad, rough match" in emails[0]["text"]


async def test_no_application_from_a_short_ad(
    signed_in: httpx.AsyncClient, jooble: FakeSource, ai: FakeAIClient
) -> None:
    short = (await _jobs(signed_in))["Zamrud Labs"]
    response = await signed_in.post("/api/v1/kits", json={"match_id": short["id"]})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "short_ad"


async def test_pasting_the_full_ad_measures_the_same_job_again(
    signed_in: httpx.AsyncClient, jooble: FakeSource, ai: FakeAIClient
) -> None:
    short = (await _jobs(signed_in))["Zamrud Labs"]
    await signed_in.patch(f"/api/v1/matches/{short['id']}", json={"status": "saved"})

    thin = await signed_in.post(FULL, json={"match_id": short["id"], "text": "Too short."})
    assert thin.status_code == 422
    assert thin.json()["error"]["code"] == "too_short"

    started = await signed_in.post(FULL, json={"match_id": short["id"], "text": FULL_AD})
    assert started.status_code == 202, started.text
    after = (await signed_in.get(f"/api/v1/matches/{short['id']}")).json()
    assert after["job"]["short_ad"] is False
    assert after["description"] == FULL_AD.strip()
    assert after["job"]["url"] == short["job"]["url"]  # still applied for on Jooble
    assert after["score"] > short["score"]
    assert after["status"] == "saved"
    assert after["application"] is not None  # it stays on My applications

    again = await signed_in.post(FULL, json={"match_id": short["id"], "text": FULL_AD})
    assert again.json()["error"]["code"] == "has_full_ad"

    # The next search doesn't bring the short one back.
    await signed_in.post("/api/v1/briefs/run")
    items = (await signed_in.get("/api/v1/matches")).json()["items"]
    assert sum(item["job"]["company"] == "Zamrud Labs" for item in items) == 1


async def test_a_pasted_ad_is_private(
    signed_in: httpx.AsyncClient,
    client: httpx.AsyncClient,
    jooble: FakeSource,
    ai: FakeAIClient,
) -> None:
    short = (await _jobs(signed_in))["Zamrud Labs"]
    await signed_in.post(FULL, json={"match_id": short["id"], "text": FULL_AD})
    await signed_in.post("/api/v1/auth/logout")
    await client.post(
        "/api/v1/auth/register",
        json={"name": "Farah", "email": "farah@example.com", "password": "correct-horse-2"},
    )
    theirs = (await _jobs(client))["Zamrud Labs"]
    assert theirs["job"]["short_ad"] is True  # they still see the site's own short text
    other = await client.post(FULL, json={"match_id": short["id"], "text": FULL_AD})
    assert other.status_code == 404
