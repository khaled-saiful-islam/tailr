"""When a person's next edition is due: with their daily job update, else 7:00 their time."""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta

from app.core.clock import utcnow, zone
from app.modules.radar.schedule import next_brief_at
from app.modules.radar.settings import RadarSettings

DEFAULT_TIME = time(7, 0)


def next_edition_at(
    radar: RadarSettings | None, timezone: str | None, now: datetime | None = None
) -> datetime:
    now = now or utcnow()
    if radar is not None and not radar.paused:
        due = next_brief_at(radar, timezone, now)
        if due is not None:
            return due
    tz = zone(timezone)
    local = now.astimezone(tz)
    candidate = datetime.combine(local.date(), DEFAULT_TIME, tzinfo=tz)
    if candidate <= local:
        candidate = datetime.combine(local.date() + timedelta(days=1), DEFAULT_TIME, tzinfo=tz)
    return candidate.astimezone(UTC)
