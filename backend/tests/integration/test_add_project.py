"""Adding a project from My CV or My website: it lands in the profile, and in the CV too."""

from __future__ import annotations

from typing import Any

import httpx
import pytest

from app.modules.profile.document import draft_to_document
from tests.factories import sample_draft

SIDE_PROJECT = {
    "name": "Jawi transliterator",
    "role": "Solo builder",
    "url": "https://github.com/aina/jawi",
    "summary": "Turns Rumi Malay into Jawi script in the browser.",
    "ongoing": True,
}


@pytest.fixture(autouse=True)
def shell(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_shell(request: object = None) -> str:
        return "<!doctype html><html><body></body></html>"

    monkeypatch.setattr("app.modules.cv.router.load_shell", fake_shell)


async def _profile(client: httpx.AsyncClient) -> None:
    document = draft_to_document(sample_draft()).model_dump(mode="json")
    response = await client.put("/api/v1/profile", json={"document": document, "version": 0})
    assert response.status_code == 200, response.text


async def _cv(client: httpx.AsyncClient) -> dict[str, Any]:
    response = await client.get("/api/v1/cv")
    assert response.status_code == 200, response.text
    return response.json()


async def test_a_project_added_on_the_cv_joins_profile_and_cv(
    signed_in: httpx.AsyncClient,
) -> None:
    await _profile(signed_in)
    cv = await _cv(signed_in)
    # An edit on the CV that must survive the new project.
    edited = await signed_in.put(
        "/api/v1/cv",
        json={"version": cv["version"], "content": {**cv["content"], "headline": "Edited"}},
    )
    assert edited.status_code == 200, edited.text

    response = await signed_in.post(
        "/api/v1/cv/projects", params={"version": edited.json()["version"]}, json=SIDE_PROJECT
    )

    assert response.status_code == 200, response.text
    body = response.json()
    profile = (await signed_in.get("/api/v1/profile")).json()
    added = profile["document"]["projects"][-1]
    assert added["name"] == "Jawi transliterator"
    assert added["ongoing"] is True
    assert body["content"]["projects"][-1]["project_id"] == added["id"]
    assert body["content"]["headline"] == "Edited"
    # The CV still counts as up to date with the profile.
    assert body["stale"] is False


async def test_adding_on_a_stale_cv_is_refused(signed_in: httpx.AsyncClient) -> None:
    await _profile(signed_in)
    cv = await _cv(signed_in)
    await signed_in.put("/api/v1/cv", json={"version": cv["version"], "options": {}})
    response = await signed_in.post(
        "/api/v1/cv/projects", params={"version": cv["version"]}, json=SIDE_PROJECT
    )
    assert response.status_code == 409


async def test_a_project_needs_a_name(signed_in: httpx.AsyncClient) -> None:
    await _profile(signed_in)
    response = await signed_in.post("/api/v1/profile/projects", json={"name": "  "})
    assert response.status_code == 422


async def test_a_project_added_on_the_website_joins_the_profile(
    signed_in: httpx.AsyncClient,
) -> None:
    await _profile(signed_in)
    before = (await signed_in.get("/api/v1/profile")).json()
    response = await signed_in.post("/api/v1/profile/projects", json=SIDE_PROJECT)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["version"] == before["version"] + 1
    assert body["document"]["projects"][-1]["name"] == "Jawi transliterator"


async def test_an_ongoing_project_says_so_on_the_cv(signed_in: httpx.AsyncClient) -> None:
    await _profile(signed_in)
    cv = await _cv(signed_in)
    await signed_in.post(
        "/api/v1/cv/projects", params={"version": cv["version"]}, json=SIDE_PROJECT
    )
    html = (await signed_in.get("/api/v1/cv/document.html")).text
    assert "Solo builder · Ongoing" in html


@pytest.mark.parametrize(
    "extra",
    [
        {"bullets": [{"text": "x" * 601}]},
        {"bullets": [{"text": "  "}]},
        {"bullets": [{"text": "Shipped it."}] * 21},
        {"summary": "x" * 1501},
        {"role": "x" * 161},
        {"url": "https://example.com/" + "x" * 500},
    ],
)
async def test_a_project_past_its_limits_is_refused_plainly(
    signed_in: httpx.AsyncClient, extra: dict[str, Any]
) -> None:
    await _profile(signed_in)
    for path, params in (
        ("/api/v1/profile/projects", {}),
        ("/api/v1/cv/projects", {"version": (await _cv(signed_in))["version"]}),
    ):
        response = await signed_in.post(path, params=params, json={**SIDE_PROJECT, **extra})
        assert response.status_code == 422, response.text
