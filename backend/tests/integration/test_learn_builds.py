# ruff: noqa: F401, F811  (the fixtures of test_learn are reused by name)
"""An edition that can't be built: tried again a few times, then said plainly, never a page
that loads for ever."""

from __future__ import annotations

import uuid
from datetime import timedelta
from typing import Any

import httpx
import pytest
from sqlalchemy import select, update

from app.ai.fake import FakeAIClient
from app.core.clock import utcnow
from app.core.db import session_scope
from app.modules.learn import edition
from app.modules.learn.edition import MAX_BUILD_ATTEMPTS
from app.modules.learn.models import EditionStatus, LearnEdition
from app.modules.learn.service import RETRIES_PER_HOUR
from tests.integration.test_learn import (
    API,
    FakeLearnSource,
    FakeWeb,
    _fill,
    _ready,
    _today,
    ai,
    sources,
    web,
)


class WorkerDiedError(BaseException):
    """Not an Exception: like a killed worker, it gives the build no chance to tidy up."""


async def _edition() -> LearnEdition:
    async with session_scope() as db:
        row = (await db.execute(select(LearnEdition))).scalar_one()
        db.expunge(row)
        return row


async def _set(**values: Any) -> None:
    async with session_scope() as db:
        await db.execute(update(LearnEdition).values(**values))


async def _minutes_later(minutes: int) -> None:
    await _set(updated_at=utcnow() - timedelta(minutes=minutes))


async def _news_state(client: httpx.AsyncClient) -> str:
    return str((await client.get(f"{API}/news")).json()["state"])


async def _retry(client: httpx.AsyncClient) -> dict[str, Any]:
    response = await client.post(f"{API}/today/retry")
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


class Builds:
    """Stands in for the build, going wrong the same way every time."""

    def __init__(self, error: BaseException) -> None:
        self.error = error
        self.tries = 0

    async def __call__(self, edition_id: uuid.UUID) -> None:
        self.tries += 1
        raise self.error


async def _fail_until_given_up(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> Builds:
    builds = Builds(RuntimeError("database went away"))
    monkeypatch.setattr(edition, "_build", builds)
    for _ in range(MAX_BUILD_ATTEMPTS):
        await _today(client)
        await _minutes_later(5)
    assert builds.tries == MAX_BUILD_ATTEMPTS
    return builds


async def test_a_build_that_kills_the_worker_is_given_up_after_three_tries(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # The queue hands a dead worker's job to the next one, which it kills as well: 32 times
    # on 24 December 2026, while the page said "Reading today's AI news for you".
    await _ready(signed_in)
    await _fill()
    builds = Builds(WorkerDiedError())
    monkeypatch.setattr(edition, "_build", builds)
    await signed_in.get(f"{API}/today")  # the tests' own queue outlives it
    assert builds.tries == 1
    edition_id = (await _edition()).id
    for _ in range(MAX_BUILD_ATTEMPTS - 1):
        await _minutes_later(11)
        with pytest.raises(WorkerDiedError):
            await edition.build(edition_id)
    assert (await _today(signed_in))["state"] == "building"

    await _minutes_later(11)
    await edition.build(edition_id)  # handed out once more: not tried, and no harm done
    row = await _edition()
    assert builds.tries == MAX_BUILD_ATTEMPTS
    assert row.status == EditionStatus.FAILED
    assert row.error
    assert (await _today(signed_in))["state"] == "failed"
    assert await _news_state(signed_in) == "failed"


async def test_failed_builds_are_retried_by_themselves_then_the_page_says_so(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _ready(signed_in)
    await _fill()
    builds = Builds(RuntimeError("database went away"))
    monkeypatch.setattr(edition, "_build", builds)
    for attempt in range(1, MAX_BUILD_ATTEMPTS + 1):
        body = await _today(signed_in)
        assert builds.tries == attempt
        given_up = attempt == MAX_BUILD_ATTEMPTS
        assert body["state"] == ("failed" if given_up else "building")
        assert await _news_state(signed_in) == body["state"]
        await _minutes_later(5)

    assert (await _today(signed_in))["state"] == "failed"  # and it stays given up
    assert builds.tries == MAX_BUILD_ATTEMPTS


async def test_try_again_builds_it_and_starts_the_count_afresh(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _ready(signed_in)
    await _fill()
    await _fail_until_given_up(signed_in, monkeypatch)
    monkeypatch.undo()
    body = await _retry(signed_in)
    assert body["state"] == "ready"
    assert len(body["posts"]) == 3
    row = await _edition()
    assert (row.build_attempts, row.error) == (0, None)


async def test_try_again_is_one_try_and_says_so_when_it_fails_too(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _ready(signed_in)
    await _fill()
    builds = await _fail_until_given_up(signed_in, monkeypatch)
    for pressed in range(1, RETRIES_PER_HOUR + 1):
        assert (await _retry(signed_in))["state"] == "failed"
        assert builds.tries == MAX_BUILD_ATTEMPTS + pressed
    refused = await signed_in.post(f"{API}/today/retry")
    assert refused.status_code == 429
    assert (await _today(signed_in))["state"] == "failed"


async def test_try_again_leaves_a_finished_edition_alone(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    before = await _today(signed_in)
    built_at = (await _edition()).built_at
    assert (await _retry(signed_in))["posts"] == before["posts"]
    assert (await _edition()).built_at == built_at


async def test_try_again_is_for_signed_in_people(client: httpx.AsyncClient) -> None:
    assert (await client.post(f"{API}/today/retry")).status_code == 401


async def test_a_build_whose_job_was_lost_starts_again_on_a_visit(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    await _today(signed_in)
    await _set(status=EditionStatus.BUILDING, built_at=None, updated_at=utcnow())
    assert (await _today(signed_in))["state"] == "building"  # still being built: left alone
    await _minutes_later(60)
    assert (await _today(signed_in))["state"] == "ready"


async def test_a_lost_last_try_is_given_up_on_a_visit_not_queued_for_ever(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    await _today(signed_in)
    await _set(status=EditionStatus.BUILDING, built_at=None, build_attempts=MAX_BUILD_ATTEMPTS)
    await _minutes_later(60)
    assert (await _today(signed_in))["state"] == "failed"
    assert (await _edition()).error
    assert (await _retry(signed_in))["state"] == "ready"


async def test_a_second_job_for_the_last_try_doesnt_end_it(
    signed_in: httpx.AsyncClient, sources: list[FakeLearnSource], web: FakeWeb, ai: FakeAIClient
) -> None:
    await _ready(signed_in)
    await _fill()
    await _today(signed_in)
    await _set(
        status=EditionStatus.BUILDING, build_attempts=MAX_BUILD_ATTEMPTS, updated_at=utcnow()
    )
    await edition.build((await _edition()).id)
    assert (await _edition()).status == EditionStatus.BUILDING


async def test_checking_for_new_posts_also_gets_past_a_given_up_build(
    signed_in: httpx.AsyncClient,
    sources: list[FakeLearnSource],
    web: FakeWeb,
    ai: FakeAIClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _ready(signed_in)
    await _fill()
    await _fail_until_given_up(signed_in, monkeypatch)
    monkeypatch.undo()
    checked = await signed_in.post(f"{API}/refresh")
    assert checked.json()["result"] == {"added": 3}
    assert (await _today(signed_in))["state"] == "ready"
