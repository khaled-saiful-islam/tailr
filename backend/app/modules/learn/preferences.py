"""A person's Learn settings: made on first use from what Tailr knows, changed on the page."""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import utcnow
from app.modules.auth.models import User
from app.modules.learn.models import LearnSettings
from app.modules.learn.professions import BY_KEY
from app.modules.learn.profile_map import Background, Guess, ai_guess, background, keyword_guess
from app.modules.learn.repository import LearnRepository
from app.modules.learn.schedule import next_edition_at
from app.modules.learn.schemas import LearnSettingsOut, LearnSettingsUpdate, ProfessionGroupOut
from app.modules.profile.service import ProfileService
from app.modules.radar.service import RadarService
from app.modules.radar.settings import RadarSettings


async def radar_for(db: AsyncSession, user: User) -> RadarSettings | None:
    return await RadarService(db).settings_for(user.id)


async def background_for(db: AsyncSession, user: User) -> Background:
    document = await ProfileService(db).document_for(user.id)
    return background(document, await radar_for(db, user))


def settings_out(row: LearnSettings | None, guess: Guess, info: Background) -> LearnSettingsOut:
    groups = list(row.groups) if row else guess.groups
    return LearnSettingsOut(
        depth=(row.depth if row else guess.depth),
        depth_guessed=row.depth_guessed if row else True,
        topics=list(row.topics) if row else guess.topics,
        language=(row.language if row else "en"),
        groups=[
            ProfessionGroupOut(key=key, label=BY_KEY[key].label) for key in groups if key in BY_KEY
        ],
        groups_guessed=row.groups_guessed if row else True,
        has_profile=info.has_profile,
    )


async def ensure(db: AsyncSession, user: User, info: Background) -> LearnSettings | None:
    """The person's settings, guessed from keywords the first time. None until they have a
    profile or Search settings to guess from."""
    repo = LearnRepository(db)
    row = await repo.settings(user.id)
    if row is not None or not info.eligible:
        return row
    guess = keyword_guess(info)
    radar = await radar_for(db, user)
    return await repo.add_settings(
        {
            "user_id": user.id,
            "depth": guess.depth,
            "topics": guess.topics,
            "language": "en",
            "groups": guess.groups,
            "next_edition_at": next_edition_at(radar, user.timezone, utcnow()),
        }
    )


async def refine(db: AsyncSession, user: User) -> None:
    """Once per person, let the AI improve the guesses they haven't changed."""
    repo = LearnRepository(db)
    row = await repo.settings(user.id, lock=True)
    if row is None or row.ai_mapped:
        return
    row.ai_mapped = True
    if not (row.groups_guessed or row.depth_guessed or row.topics_guessed):
        return
    guess = await ai_guess(await background_for(db, user), user.id)
    if guess is None:
        return
    if row.groups_guessed:
        row.groups = guess.groups
    if row.depth_guessed:
        row.depth = guess.depth
    if row.topics_guessed:
        row.topics = guess.topics


def apply_update(row: LearnSettings, update: LearnSettingsUpdate) -> None:
    """Changes apply from the next edition; anything changed is no longer a guess."""
    if update.depth is not None:
        row.depth, row.depth_guessed = update.depth, False
    if update.topics is not None:
        row.topics, row.topics_guessed = update.topics, False
    if update.language is not None:
        row.language = update.language
    if update.groups is not None:
        row.groups, row.groups_guessed = update.groups, False
