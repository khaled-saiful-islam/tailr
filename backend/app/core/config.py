"""Application settings, read once from the environment.

Every tunable lives here so the rest of the code asks `get_settings()` instead of
reading `os.environ`. Defaults are safe for local development; production must
override the secrets (see `validate_for_production`).
"""

from __future__ import annotations

from enum import StrEnum
from functools import lru_cache
from typing import Annotated, Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Environment(StrEnum):
    DEVELOPMENT = "development"
    TEST = "test"
    PRODUCTION = "production"


_DEV_SECRET = "dev-only-secret-change-me"  # noqa: S105 - placeholder, refused in production
_DEV_MAIL_HOSTS = frozenset({"localhost", "127.0.0.1", "mailpit"})


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    # App
    app_name: str = "Tailr"
    app_env: Environment = Environment.DEVELOPMENT
    log_level: str = "INFO"
    secret_key: str = _DEV_SECRET
    public_web_url: str = "http://localhost:8400"
    # The built public-page shell (frontend/public.html). Public profile pages are this
    # file with the profile's link-preview tags and data filled in.
    web_shell_url: str = "http://frontend/public.html"
    # Development only: the Vite dev server's shell, for pages requested through Vite (its
    # proxy marks them with the dev-shell header). Unset in production, so the header does
    # nothing there.
    dev_shell_url: str | None = None
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:8400", "http://localhost:8403"]
    )

    # Infrastructure
    database_url: str = "postgresql+asyncpg://tailr:tailr@localhost:8402/tailr"
    redis_url: str = "redis://localhost:8404/0"
    renderer_url: str = "http://localhost:8406"
    storage_dir: str = "/srv/data/files"

    # Sessions
    session_cookie_name: str = "tailr_session"
    session_ttl_days: int = 30
    cookie_secure: bool = False

    # AI (ILMU, OpenAI-compatible)
    llm_base_url: str = "https://api.ilmu.ai/v1"
    llm_api_key: str = ""
    llm_model: str = "ilmu-v3.1"
    llm_fast_model: str = "ilmu-mini-v3.3"
    llm_vision_model: str = "ilmu-vision-v1.3"
    embedding_model: str = "bge-m3"
    embedding_dimensions: int = 1024
    rerank_model: str = "bge-reranker"
    llm_timeout_seconds: float = 120.0
    llm_max_concurrency: int = 6
    ai_daily_budget_tokens: int = 1_500_000

    # Default admin, created on first start (change the password before going live)
    seed_admin_username: str = "admin"
    seed_admin_password: str = "admin"  # noqa: S105 - documented dev default, refused in production
    seed_admin_email: str = "admin@tailr.local"
    # `make demo`: the demo account's password. Seeding refuses this default in production.
    seed_demo_password: str = "Tailr-demo-2026"  # noqa: S105 - documented demo default

    # Uploads
    upload_max_mb: int = 10

    # Job sources. JobStreet is left out: since December 2026 it refuses automatic searches
    # (docs/job-sources.md).
    sources_enabled: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["linkedin", "jooble"]
    )
    # Jooble's official job API: free key from https://my.jooble.org/api/about, 100 searches a
    # day (reset at midnight UTC). Off without a key. The cap leaves a few searches spare.
    jooble_api_key: str = ""
    jooble_daily_cap: int = Field(90, ge=0)
    source_search_cache_seconds: int = 3600
    source_requests_per_minute: int = 20
    source_user_agent: str = (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"
    )
    brief_max_queries: int = 4
    brief_max_new_details: int = 40
    brief_candidate_pool: int = 60
    brief_rerank_keep: int = 25
    brief_explain_top: int = 15

    # Learn: the daily edition about the AI world
    # Comma-separated plug-ins: feeds, pages, hn, github, hf, arxiv, web. Remove one to switch
    # it off.
    learn_sources_enabled: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["feeds", "pages", "hn", "github", "hf", "arxiv", "web"]
    )
    # Shared AI work (reading posts, summaries) runs on a system account with its own cap,
    # separate from each person's allowance.
    learn_ai_daily_tokens: int = 2_000_000
    # The most posts a person's edition holds in a day; "Check for new posts" fills up to it.
    learn_edition_size: int = 20
    # "AI heart" (0-100: how central a post is to the AI world). Posts under the floor never
    # enter an edition; a post only for non-tech fields has the lower profession floor. A
    # GitHub patch release needs `learn_heart_patch_min`.
    learn_heart_floor: int = Field(50, ge=0, le=100)
    learn_heart_floor_profession: int = Field(35, ge=0, le=100)
    learn_heart_patch_min: int = Field(75, ge=0, le=100)
    learn_big_updates_per_day: int = 2
    learn_big_score_min: int = 75
    learn_retention_days: int = 7  # unsaved posts are deleted this long after they were found
    learn_process_batch: int = 60
    learn_text_max_chars: int = 12_000
    learn_fetch_max_bytes: int = 1_500_000
    learn_items_per_feed: int = 12
    learn_hn_min_score: int = 50
    learn_arxiv_max: int = 8
    learn_hf_max: int = 12
    learn_hf_papers_max: int = 10
    # Read-aloud audio (ILMU text to speech), cached and shared.
    learn_tts_model: str = "ilmu-tts-v2.1"
    # ILMU's warm female voice, the one Mentora uses. voice_4 (alias marin) is its brighter
    # one; voice_2, voice_3 and voice_5 are male.
    learn_tts_voice: str = "voice_1"
    # 0.8 is the calmest ILMU allows, about 155 words a minute for a summary; 1.0 is its
    # own, faster pace. ILMU refuses anything outside 0.8 to 1.2.
    learn_tts_speed: float = Field(0.8, ge=0.8, le=1.2)
    # "Check for new posts": skip collecting if it was done this recently; at most this many added.
    learn_refresh_min_minutes: int = 10
    learn_refresh_max: int = 5
    # Optional: raises GitHub's limit for reading release notes (60 an hour without it).
    github_token: str = ""
    # Web search (SerpAPI, Google News). Off unless a key is set. Queries come only from fixed
    # lists in code (core AI news, profession groups), never from anyone's CV or settings.
    # The plan is shared with two other apps; the budget is in `learn/sources/websearch.py`.
    serpapi_key: str = ""
    learn_search_daily_cap: int = 300
    learn_search_queries_per_group: int = 2
    # Daily Read chat: questions a person may ask in 24 hours; chat's share of the day's
    # searches (never more than Daily Read leaves room for, see `learn/chat/search.py`);
    # searches held back for explainers and "Check for new posts"; a read page's length.
    learn_chat_questions_daily: int = 20
    learn_chat_search_daily_cap: int = 100
    learn_chat_search_reserve: int = 30
    learn_chat_page_chars: int = 12_000

    # Email
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_from: str = "Tailr <brief@tailr.local>"
    # A mail provider: "starttls" on 587 or "ssl" on 465, plus its login. Mailpit needs neither.
    smtp_security: Literal["none", "starttls", "ssl"] = "none"
    smtp_username: str = ""
    smtp_password: str = ""
    email_enabled: bool = True

    @field_validator("cors_origins", "sources_enabled", "learn_sources_enabled", mode="before")
    @classmethod
    def _split_csv(cls, value: object) -> object:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value

    @property
    def is_production(self) -> bool:
        return self.app_env == Environment.PRODUCTION

    @property
    def upload_max_bytes(self) -> int:
        return self.upload_max_mb * 1024 * 1024

    def validate_for_production(self) -> None:
        """Refuse to boot production with development secrets."""
        if not self.is_production:
            return
        problems = []
        if self.secret_key == _DEV_SECRET or len(self.secret_key) < 32:
            problems.append("SECRET_KEY must be a random string of 32+ characters")
        if not self.cookie_secure:
            problems.append("COOKIE_SECURE must be true behind HTTPS")
        if self.seed_admin_password == "admin":  # noqa: S105
            problems.append("SEED_ADMIN_PASSWORD must not be the default 'admin'")
        if not self.llm_api_key:
            problems.append("LLM_API_KEY is required")
        if self.email_enabled and self.smtp_host in _DEV_MAIL_HOSTS:
            problems.append("EMAIL_ENABLED needs a real mail server in SMTP_HOST (or turn it off)")
        if problems:
            raise RuntimeError("Unsafe production config: " + "; ".join(problems))


@lru_cache
def get_settings() -> Settings:
    return Settings()
