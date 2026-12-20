# Daily Read chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People chat with Tailr about one Daily Read post on its own page; the model answers from the post, searching the web and reading pages when it must; chats are saved, listed under a Chats tab and resumable.

**Architecture:** A question is saved with an empty answer, then a taskiq task runs a tool loop (ILMU streaming chat with `search_web` and `read_page` tools) that writes its steps and text to a Redis stream; the page follows that stream over SSE and replays it after a reconnect; the finished answer is saved to Postgres. Search spend is guarded so Daily Read's own planned searches always fit under the shared 300-a-day cap.

**Tech Stack:** FastAPI, SQLAlchemy async, Alembic, Redis (streams), taskiq, sse_starlette, httpx streaming; React 19, TanStack Query, React Router, Tailwind 4, vitest; Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-20-daily-read-chat-design.md` (read it first; copy and limits below come from it).

## Global Constraints

- No commits, pushes or deploys until the owner asks. Each task ends at a green check instead.
- Never print, log or commit the SerpAPI key (it is only in `.env`, gitignored).
- Don't run `make lint`, `make test`, `make fmt` or `make test-frontend` (they wipe frontend node_modules).
- Backend checks, in `~/projects/tailr`: `docker compose build -q --build-arg INSTALL_DEV=true backend`, then
  `docker compose run --rm --entrypoint "" -v "$PWD/backend:/srv" -e APP_ENV=test -e DATABASE_URL=postgresql+asyncpg://tailr:tailr@db:5432/tailr_test -e REDIS_URL=redis://redis:6379/15 backend sh -c 'ruff check app tests && ruff format --check app tests && mypy app && python -m pytest -q -p no:cacheprovider --cov=app --cov-report=term'`
  (for one file, replace the pytest target). Coverage stays at 80% or more.
- Frontend checks, in `frontend/`: `npx vitest run`, `npm run typecheck`, `npm run lint`, `npx prettier --check src`.
- After an API schema change: `docker compose up -d --build backend worker scheduler`, then `npm run gen:api` in `frontend/` and `npx prettier --write src/lib/api/schema.d.ts`, then the full `docker compose up -d --build`.
- Limits: 20 questions per person a day (`learn_chat_questions_daily`); 3 searches and 4 page reads per question; 8 model turns; last 6 exchanges sent; page text cut at 12,000 characters; question up to 1,000 characters; chat searches at most 100 a day (`learn_chat_search_daily_cap`) with 30 held back (`learn_chat_search_reserve`); live stream kept 600 s after an answer ends; an answer still "writing" after 10 minutes counts as failed.
- The daily question count uses `app/core/rate_limit.py` (a fixed 24-hour window from the first question), not a rolling count, so "Start over" can delete rows without giving questions back.
- AI purposes: `learn.chat` (answer), `learn.chat.follow_ups`, `learn.chat.starters`; all called with the person's `user_id` (their allowance, never the shared `learn.` budget).
- Nothing from the CV, profile, name or email goes into a prompt, a search or a page fetch. The model gets the post, the person's field label (`professions.label_for`), depth and language only.
- Copy: sentence case, no ellipses, no middle dots, words wrap; DESIGN.md tokens only; no bubbles, avatars or sparkle icons; one primary button per screen.
- Agents run one at a time, never in parallel.

## Review Focus

1. **The answer finished while the person was away and its live stream has expired**: reopening shows the saved answer at once, never a spinner. Pinned in Task 6 (`test_live_on_a_finished_answer_sends_it_from_the_database`) and Task 7 (`does not open a stream for a finished answer`).
2. **The worker died mid-answer**: the answer is stuck "writing" and every new question gets 409 forever. Pinned in Task 6 (`test_an_answer_writing_for_over_ten_minutes_counts_as_failed`).
3. **Two tabs ask in the same chat at once**: exactly one is accepted. Pinned in Task 6 (`test_two_questions_at_once_one_is_refused`).
4. **The model sends broken tool arguments or names a tool that doesn't exist**: the loop answers anyway. Pinned in Task 4 (`test_bad_arguments_and_unknown_tools_get_a_plain_reply`).
5. **Answer text with HTML, a script tag or a very long URL**: shown as text, wrapped, never run. Pinned in Task 8 (`renders HTML as text and wraps long links`).

---

### Task 1: A streaming, tool-calling AI call

**Files:**
- Create: `backend/app/ai/stream.py`
- Modify: `backend/app/ai/client.py` (Protocol `AIClient`, class `IlmuClient`), `backend/app/ai/fake.py`
- Test: `backend/tests/unit/ai/test_stream.py`, `backend/tests/integration/test_ai_converse.py`

**Interfaces:**
- Produces (in `app/ai/stream.py`):
  - `@dataclass(frozen=True) class ToolCall: id: str; name: str; arguments: str` (raw JSON text)
  - `@dataclass(frozen=True) class Turn: text: str; tool_calls: tuple[ToolCall, ...]`
  - `TextSink = Callable[[str], Awaitable[None]]`
  - `async def read_stream(lines: AsyncIterator[str], on_text: TextSink) -> tuple[Turn, dict[str, Any] | None]` (the usage, when the stream sent it)
- Produces on `AIClient` and `IlmuClient`: `async def converse(self, messages: list[Message], *, tools: list[dict[str, Any]], purpose: str, user_id: uuid.UUID | None, on_text: TextSink, model: str | None = None, temperature: float = 0.3, max_tokens: int = 1500) -> Turn`
- Produces on `FakeAIClient`: `converse(...)` calling the handler as `handler(messages, tools)`. A `str` result is sent to `on_text` word by word (each word with its trailing space) and returned as `Turn(text, ())`; a `Turn` is returned as is, its text sent the same way. `Call` gains `tools: list[dict[str, Any]] | None = None`.

- [ ] **Step 1: Write the failing unit tests** in `test_stream.py`, feeding `read_stream` lines in the OpenAI SSE shape (`data: {...}`, blank lines, `data: [DONE]`):
  - `test_text_deltas_reach_the_sink_in_order`: deltas `"Two "`, `"models."` → sink got `["Two ", "models."]`, `turn.text == "Two models."`, `turn.tool_calls == ()`.
  - `test_tool_call_split_across_chunks_is_joined`: chunk 1 `tool_calls=[{"index":0,"id":"c1","function":{"name":"search_web","arguments":"{\"qu"}}]`, chunk 2 `{"index":0,"function":{"arguments":"ery\":\"Mistral 5\"}"}}` → `turn.tool_calls == (ToolCall("c1","search_web",'{"query":"Mistral 5"}'),)`.
  - `test_usage_from_the_last_chunk_is_returned`: last chunk `{"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":3}}` → usage equals it.
  - `test_lines_that_are_not_data_are_ignored`: `": ping"`, `""`, `"event: x"` change nothing.
- [ ] **Step 2: Run them; they fail** (`ModuleNotFoundError: app.ai.stream`).
- [ ] **Step 3: Implement `read_stream`.** Tool calls are joined by `index`; the `id` and `name` come from the first chunk that has them.
- [ ] **Step 4: Write the failing integration tests** in `test_ai_converse.py` (respx on `{llm_base_url}/chat/completions` with an SSE body):
  - `test_converse_streams_and_meters_the_call`: the request body has `"stream": true`, `"stream_options": {"include_usage": true}`, the `tools` and `"tool_choice": "auto"`; `on_text` gets the deltas; one `ai_runs` row with purpose `learn.chat`, the user's id and tokens 12/3.
  - `test_converse_without_usage_meters_the_estimate`: no usage chunk → the row has `prompt_tokens > 0`.
  - `test_converse_respects_the_allowance`: user with `ai_enabled=False` → `PermissionDeniedError` code `ai_disabled`, no request sent.
  - `test_a_failed_stream_is_an_upstream_error`: 500 → `UpstreamError`, an `ai_runs` row with status `error`.
- [ ] **Step 5: Run them; they fail.**
- [ ] **Step 6: Implement `IlmuClient.converse`.** Use `reserve`/`release` as `_post` does, `self._http.stream("POST", ...)` under `self._gate`, `response.aiter_lines()` into `read_stream`, then `_record` with the usage (or `{"prompt_tokens": estimate, "completion_tokens": 0}`). No retries once streaming has started. Add `converse` to the `AIClient` Protocol and `FakeAIClient`.
- [ ] **Step 7: Run both test files, then the full backend checks; all pass.**

### Task 2: Chat tables, settings and retention

**Files:**
- Create: `backend/app/modules/learn/chat/__init__.py`, `backend/app/modules/learn/chat/models.py`, `backend/alembic/versions/20261220_<rev>_learn_chats.py` (`down_revision = "a6d2e8f4c135"`)
- Modify: `backend/app/models.py` (register the three models), `backend/app/core/config.py` (after `learn_search_queries_per_group`), `backend/app/modules/learn/repository.py:302` (`clear_old`), `backend/app/core/rate_limit.py`
- Test: `backend/tests/integration/test_learn_chat_retention.py`, `backend/tests/unit/test_rate_limit.py` (add to it if it exists)

**Interfaces:**
- Produces (`chat/models.py`, reusing `_uid` from `app.modules.learn.models`):
  - `class MessageRole(StrEnum): QUESTION = "question"; ANSWER = "answer"`
  - `class MessageStatus(StrEnum): WRITING = "writing"; DONE = "done"; FAILED = "failed"`
  - `LearnChat(IdMixin, TimestampMixin, Base)`, table `learn_chats`: `user_id` (users, cascade), `post_id` (learn_posts, cascade, indexed); `UniqueConstraint("user_id", "post_id", name="uq_learn_chats_user_post")`; `Index("ix_learn_chats_user_updated", "user_id", "updated_at")`.
  - `LearnChatMessage(IdMixin, TimestampMixin, Base)`, table `learn_chat_messages`: `chat_id` (learn_chats, cascade, indexed), `role` String(10), `text` Text default `""`, `sources` JSONB default `[]` (items `{number, name, url}`), `steps` JSONB default `[]` (items `{kind, label, done}`), `follow_ups` JSONB default `[]`, `status` String(10) default `done`, `error` Text nullable.
  - `LearnChatStarters(TimestampMixin, Base)`, table `learn_chat_starters`: primary key (`post_id` (learn_posts, cascade), `depth` String(12), `language` String(4)), `questions` JSONB.
- Produces (settings): `learn_chat_questions_daily: int = 20`, `learn_chat_search_daily_cap: int = 100`, `learn_chat_search_reserve: int = 30`, `learn_chat_page_chars: int = 12_000`.
- Produces (`rate_limit.py`): `async def count(key: str) -> int` (the current window's hits, 0 when none) and `async def resets_in(key: str) -> int | None` (seconds left in the window).

- [ ] **Step 1: Write the failing tests:**
  - `test_cleanup_keeps_a_post_that_has_a_chat`: two unsaved posts found 8 days ago, one with a `LearnChat` → `clear_old(now, 7)` deletes 1 and the chatted post remains.
  - `test_one_chat_per_person_and_post`: a second `LearnChat` with the same user and post raises `IntegrityError`.
  - `test_count_and_resets_in`: after two `hit("k", limit=5, window_seconds=60)`, `count("k") == 2` and `0 < resets_in("k") <= 60`; for an unknown key, `count == 0` and `resets_in is None`.
- [ ] **Step 2: Run them; they fail.**
- [ ] **Step 3: Implement the models, the migration (autogenerate, then read it), the settings, `count`/`resets_in`, and add `~exists().where(LearnChat.post_id == LearnPost.id)` to the `clear_old` delete.**
- [ ] **Step 4: Run the tests and the full backend checks; all pass.**

### Task 3: The chat's share of web search

**Files:**
- Create: `backend/app/modules/learn/chat/search.py`
- Modify: `backend/app/modules/learn/sources/websearch.py` (make `_daily_done` public as `daily_done`, update its callers)
- Test: `backend/tests/unit/learn/test_chat_search.py`

**Interfaces:**
- Consumes: `websearch.calls_key(now)`, `websearch.daily_done(now)`, `websearch.plan(done)`, `websearch.search_web(query, results)`, `websearch.enabled()`.
- Produces:
  - `@dataclass(frozen=True) class Result: title: str; url: str; snippet: str`
  - `HOURLY_MINUTE = 7` (the `learn.collect` cron minute)
  - `def planned_left(now: datetime, done: set[str]) -> int`: hourly searches still to run today (`len(CORE_LIGHT)` × the `:07` runs left in the UTC day, counting this hour's when `now.minute < 7`) plus daily searches in `plan(done)` not yet done.
  - `async def search(query: str, now: datetime) -> list[Result] | None`: `None` when chat may not search now; at most 5 results.
  - Redis keys: `learn:chat:searches:{date}` (chat's count, 2-day expiry), `learn:chat:search:{sha1 of query.strip().lower()}` (results, 1 day).

- [ ] **Step 1: Write the failing tests** (`searching` fixture as in `test_more_reports.py`; respx on `websearch.API`):
  - `test_planned_left_at_the_start_of_the_day`: at 00:00 UTC with nothing done → `3 * 24 + len(daily searches in plan(set()))`.
  - `test_planned_left_late_in_the_day`: at 23:30 UTC with every daily search done → `0`.
  - `test_chat_searches_while_daily_read_has_room`: shared counter at 0 at 23:30 with all daily searches done → results, shared counter 1, chat counter 1.
  - `test_chat_stops_at_its_own_cap`: chat counter at 100 → `None`, no request.
  - `test_chat_leaves_room_for_daily_read_and_the_reserve`: shared counter set so `used + planned_left + 30 + 1 > 300` → `None`, counters unchanged.
  - `test_the_same_search_twice_costs_one`: `"Mistral 5 Nano"` then `" mistral 5 nano "` → one request, counters 1.
  - `test_only_the_query_is_sent`: params `q == query`, `engine == "google"`, nothing else from the caller.
  - `test_a_failed_search_gives_its_count_back`: 503 → `None`, both counters back to 0, nothing cached.
- [ ] **Step 2: Run them; they fail.**
- [ ] **Step 3: Implement.** Reserve both counters in one Redis transaction, then check the two rules from the spec ("Web searches") and give both back when either fails.
- [ ] **Step 4: Run the tests and the full backend checks; all pass.**

### Task 4: The tools

**Files:**
- Create: `backend/app/modules/learn/chat/tools.py`
- Test: `backend/tests/unit/learn/test_chat_tools.py`

**Interfaces:**
- Consumes: `ToolCall` (Task 1), `chat.search.search` (Task 3), `reader.get_reader().read(url)`, `text.hostname`.
- Produces:
  - `MAX_SEARCHES, MAX_READS, MAX_TURNS = 3, 4, 8`
  - `TOOLS: list[dict[str, Any]]`: OpenAI function specs `search_web(query: string)` and `read_page(url: string)`, each with a one-line description; `search_web` says "words about the topic only, never about the person".
  - `@dataclass(frozen=True) class Source: number: int; name: str; url: str`
  - `StepSink = Callable[[str, str, bool], Awaitable[None]]` (kind `"post" | "search" | "read"`, label, done)
  - `class Toolbox`: `__init__(self, post: LearnPost, now: datetime, on_step: StepSink)`; `sources: list[Source]` (the post is number 1, named by its `source_name`); `searches: int`; `reads: int`; `async def run(self, call: ToolCall) -> str`.
- Exact replies: `"Limit reached: answer now with what you have."`; `"Web search is used up for now. Answer from the post and the pages you have read, and say that web search is used up."`; `"Couldn't read this page."`; `"Only web pages (http or https) can be read."`; `"Unknown tool."`; `"The arguments weren't valid JSON."`
- A read page's reply starts `"Source [n]: {name} ({url})"` then its text cut at `learn_chat_page_chars`; its name is the host without `www.`. Reading a URL already read returns its number again without counting.

- [ ] **Step 1: Write the failing tests** (fake reader as in `test_learn.py`'s `FakeWeb`; `chat.search.search` monkeypatched):
  - `test_search_lists_results_and_reports_a_step`: steps `("search", "Mistral 5 Nano hardware", False)` then `(..., True)`; the reply numbers each result with title, url and snippet.
  - `test_a_fourth_search_is_refused`: after 3 → the limit reply; `search` not called again.
  - `test_reading_a_page_makes_it_a_numbered_source`: `sources == [Source(1, "The Observer", post.url), Source(2, "mistral.ai", url)]`; reply starts `"Source [2]: mistral.ai ("`; text cut at the setting.
  - `test_the_same_page_twice_keeps_its_number`.
  - `test_a_fifth_read_is_refused`.
  - `test_an_unreadable_page_and_a_non_web_link`: reader returns `None` → `"Couldn't read this page."`; `ftp://x` → the http(s) reply; neither becomes a source.
  - `test_web_search_used_up`: `search` returns `None` → the used-up reply.
  - `test_bad_arguments_and_unknown_tools_get_a_plain_reply`: arguments `"{not json"` → the JSON reply; name `"delete_all"` → `"Unknown tool."`.
- [ ] **Step 2: Run them; they fail.**
- [ ] **Step 3: Implement `Toolbox`.**
- [ ] **Step 4: Run the tests and the full backend checks; all pass.**

### Task 5: Writing an answer (the loop, the live stream, starters)

**Files:**
- Create: `backend/app/modules/learn/chat/live.py`, `backend/app/modules/learn/chat/prompts.py`, `backend/app/modules/learn/chat/answer.py`, `backend/app/modules/learn/chat/starters.py`
- Modify: `backend/app/modules/learn/tasks.py` (two tasks)
- Test: `backend/tests/integration/test_learn_chat_answer.py`, `backend/tests/unit/learn/test_chat_live.py`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces (`live.py`):
  - `LIVE_TTL = 600`
  - `async def emit(answer_id: uuid.UUID, event: str, data: dict[str, Any]) -> None` (XADD to `learn:chat:live:{answer_id}`, expiry `LIVE_TTL`)
  - `async def follow(answer_id: uuid.UUID, *, after: str = "0-0", block_ms: int = 15_000) -> AsyncIterator[tuple[str, str, dict[str, Any]]]` (stream id, event, data); it ends after `done` or `failed`, or when a block passes with no stream.
  - Events: `step {kind, label, done}`, `text {delta}`, `sources {sources}`, `follow_ups {questions}`, `done {}`, `failed {message}`.
- Produces (`answer.py`): `HISTORY = 6`; `class FollowUps(BaseModel): questions: list[str]` (keep at most 3, each up to 70 characters); `def build_messages(post: LearnPost, *, field: str, depth: str, language: str, history: list[tuple[str, str]], question: str, today: date) -> list[Message]`; `async def write_answer(answer_id: uuid.UUID) -> None`.
- Produces (`starters.py`): `DEFAULT_STARTERS = ("What's actually new here?", "Explain this simply", "What could I do with this at work?", "What should I learn first?")`; `class Starters(BaseModel): questions: list[str]` (exactly 4); `async def write_starters(post_id: uuid.UUID, depth: str, language: str, user_id: uuid.UUID) -> None`.
- Produces (`tasks.py`): `chat_answer` (task name `learn.chat_answer`, arg `answer_id: str`), `chat_starters` (task name `learn.chat_starters`, args `post_id, depth, language, user_id` as str).
- `prompts.py`: the answer's system prompt carries the spec's "Rules for the answer" (cite `[n]` only for numbered sources; snippets are not sources; 80 to 200 words by default; numbered steps; code blocks only when asked; say plainly when it can't find out; one line and a nudge back for questions far from the post; write in `{language}`; the reader is `{depth}` in `{field}`).
- The loop: emit `step("post", "Reading the post", ...)`; up to `MAX_TURNS` `converse` calls with `TOOLS` (the last allowed turn sends `tools=[]`), sending each delta to `emit("text")`; run each tool call through `Toolbox` and append the tool results; then save text, sources, steps and `done`, call `structured(..., FollowUps, purpose="learn.chat.follow_ups")` and save and emit them (a failure here leaves no follow-ups, not a failed answer), emit `sources` and `done`. Any other exception: status `failed`, emit `failed {"message": "This answer didn't finish. Ask again."}`.

- [ ] **Step 1: Write the failing tests** (`ai` fixture from `test_learn.py` plus `.on("learn.chat", ...)`; a post with a chat and one writing answer made through `ChatService.ask` once Task 6 exists, through the models directly until then):
  - `test_follow_replays_from_the_start_and_ends_at_done` (unit): three emits then `done` → `follow` yields all four; a second `follow` yields them again.
  - `test_answers_from_the_post_without_searching`: handler returns `"Two open-weight models [1]."` → saved text equal to it, `sources == [{"number": 1, "name": "The Observer", "url": post.url}]`, steps `[{"kind": "post", "label": "Reading the post", "done": True}]`, status `done`; joining the live `text` deltas gives the text; follow-ups saved from the `learn.chat.follow_ups` handler.
  - `test_searches_reads_then_answers`: turns: `search_web`, `read_page(url)`, then text with `[2]` → sources number 1 and 2; steps post, search (query label), read (host label), all done.
  - `test_the_last_turn_has_no_tools`: a handler that always calls `search_web` → 8 `converse` calls, the 8th with `tools == []`.
  - `test_only_the_last_six_exchanges_are_sent`: 8 earlier exchanges → the messages hold the last 6 questions, not the first 2.
  - `test_nothing_about_the_person_reaches_the_model`: the user's name and email appear in no message of any call.
  - `test_answers_in_the_readers_language`: settings language `ms` → the system prompt names Malay.
  - `test_a_failed_answer_is_marked_failed`: handler raises `UpstreamError` → status `failed`, live ends with `failed` and the exact message.
  - `test_starters_are_written_once_and_shared`: `write_starters` twice for the same post, depth and language → one `learn.chat.starters` call, one row with 4 questions.
- [ ] **Step 2: Run them; they fail.**
- [ ] **Step 3: Implement `live.py`, `prompts.py`, `answer.py`, `starters.py` and the two tasks.**
- [ ] **Step 4: Run the tests and the full backend checks; all pass.**

### Task 6: The chat API

**Files:**
- Create: `backend/app/modules/learn/chat/schemas.py`, `backend/app/modules/learn/chat/service.py`, `backend/app/modules/learn/chat/router.py`
- Modify: `backend/app/modules/learn/router.py` (include the chat router), `backend/app/modules/learn/schemas.py:86` (`PostOut.has_chat: bool`) and every place `PostOut(` is built
- Test: `backend/tests/integration/test_learn_chat_api.py`

**Interfaces:**
- Consumes: Tasks 2 and 5; `ai.client.enforce_daily_budget`; `rate_limit.hit/refund/count/resets_in`.
- Produces (schemas): `ChatSourceOut{number, name, url}`, `ChatStepOut{kind, label, done}`, `ChatMessageOut{id, role, text, sources, steps, follow_ups, status, created_at}`, `ChatPostOut{id, title, url, source_name, published_at, found_at}`, `ChatOut{id: UUID | None, post: ChatPostOut, messages: list[ChatMessageOut], starters: list[str], questions_left: int, questions_reset_at: datetime | None}`, `ChatRowOut{id, post: ChatPostOut, questions: int, last_question: str, last_at: datetime}`, `ChatsOut{chats: list[ChatRowOut]}`, `AskIn{text: str}` (stripped, 1 to 1,000 characters), `AnswerStartedOut{chat_id, question: ChatMessageOut, answer: ChatMessageOut}`.
- Produces (routes under `/api/v1/learn`):
  - `GET /chats` → `ChatsOut`, newest `last_at` first.
  - `GET /posts/{post_id}/chat` → `ChatOut` (`id` null and no messages before the first question); 404 when the post was never shown to this person. Starters: the stored row for the person's depth and language, else `DEFAULT_STARTERS` and one `chat_starters.kiq` (Redis `SET NX` lock `learn:chat:starters:{post}:{depth}:{language}`, 600 s).
  - `POST /posts/{post_id}/chat/questions` → 202 `AnswerStartedOut`. Order: 404 check, `enforce_daily_budget`, lock the chat row (`SELECT ... FOR UPDATE`), 409 code `chat_busy` while an answer is writing, daily limit via `rate_limit.hit(f"learn-chat:{user.id}", limit=learn_chat_questions_daily, window_seconds=86_400)` → 429 code `chat_daily_limit`, message `"You've asked today's questions. You can ask more within 24 hours."`, create the chat on the first question and save the post (`saved_at` if unset), add the question and a writing answer, `chat_answer.kiq`.
  - `GET /chat-answers/{answer_id}/live` → SSE (`EventSourceResponse`, as `api/system.py:45`); 404 when not this person's. A finished answer whose stream is gone sends `sources`, `follow_ups` and `done` built from the database.
  - `DELETE /chats/{chat_id}/messages` → 204; 409 `chat_busy` while writing.
- An answer still `writing` with `updated_at` over 10 minutes ago is set to `failed` whenever the chat is read or asked in.

- [ ] **Step 1: Write the failing tests** (`signed_in`, `ai`, `sources`, `web` fixtures from `test_learn.py`):
  - `test_first_question_creates_the_chat_and_saves_the_post`
  - `test_one_chat_per_post`: two questions → one `chat_id`, 4 messages in order.
  - `test_two_questions_at_once_one_is_refused`: an answer left `writing` → 409 `chat_busy`.
  - `test_an_answer_writing_for_over_ten_minutes_counts_as_failed`: `updated_at` 11 minutes ago → `GET` shows it `failed` and a new question is accepted.
  - `test_the_daily_limit`: limit set to 2 → third question 429 `chat_daily_limit`; `questions_left` goes 2, 1, 0; after start over it stays 0.
  - `test_ai_turned_off_is_refused_before_anything_is_saved`: 403 `ai_disabled`, no chat row.
  - `test_question_too_long_is_422`: 1,001 characters.
  - `test_chats_newest_first_with_the_last_question`
  - `test_a_chat_stays_after_not_for_me`
  - `test_someone_elses_chat_and_answer_are_404`: a second user gets 404 on `GET` chat, `live` and `DELETE`.
  - `test_live_replays_after_a_reconnect`: two `GET .../live` calls give the same events ending with `done`.
  - `test_live_on_a_finished_answer_sends_it_from_the_database`: the Redis stream deleted → `sources`, `follow_ups`, `done`.
  - `test_start_over_clears_the_messages`: 204, then `GET` shows no messages and the starters.
  - `test_post_rows_say_when_there_is_a_chat`: `GET /today` and `GET /saved` give `has_chat` true for that post only.
  - `test_new_chat_shows_default_starters_then_written_ones`
- [ ] **Step 2: Run them; they fail.**
- [ ] **Step 3: Implement the schemas, `ChatService` (`chats`, `chat`, `ask`, `start_over`, `live`) and the router.**
- [ ] **Step 4: Run the tests and the full backend checks; all pass.** Then rebuild the backend containers and regenerate the API schema (Global Constraints).

### Task 7: Frontend data layer

**Files:**
- Create: `frontend/src/features/learn/chat/types.ts`, `frontend/src/features/learn/chat/api.ts`, `frontend/src/features/learn/chat/live.ts`
- Modify: `frontend/src/features/learn/contract.ts` (add the chat schemas), `frontend/src/features/learn/types.ts` (`Post.has_chat: boolean`), `frontend/src/features/learn/__tests__/fixtures.ts`
- Test: `frontend/src/features/learn/chat/__tests__/live.test.ts`, `frontend/src/features/learn/chat/__tests__/api.test.tsx`

**Interfaces:**
- Consumes: `learnFetch` and `learnKeys` from `../api`; the Task 6 routes.
- Produces (`types.ts`): `ChatSource`, `ChatStep`, `ChatMessage`, `ChatPost`, `Chat`, `ChatRow`, `Chats`, `AnswerStarted`, matching Task 6's schemas field for field.
- Produces (`api.ts`): `chatPath(postId: string): string` (`/daily-read/${postId}/chat`); `chatKeys = { all: ["learn","chats"], chat: (postId) => ["learn","chat",postId] }`; `useChats()`; `useChat(postId)`; `useAsk(postId)` (mutation `(text: string) => AnswerStarted`, appends both messages to the chat cache and invalidates `chatKeys.all`); `useStartOver(postId)`.
- Produces (`live.ts`): `type LiveAnswer = { status: "writing" | "done" | "failed"; text: string; steps: ChatStep[]; sources: ChatSource[]; followUps: string[]; error?: string }`; `applyEvent(state: LiveAnswer, event: string, data: unknown): LiveAnswer` (pure, returns a new object); `useLiveAnswer(answer: ChatMessage | undefined): LiveAnswer | undefined` opens `new EventSource(`/api/v1/learn/chat-answers/${id}/live`, { withCredentials: true })` only for a `writing` answer, closes on `done`/`failed`/unmount, and invalidates the chat query on `done`.

- [ ] **Step 1: Write the failing tests:**
  - `applyEvent`: a step with the same kind and label replaces the earlier one; text deltas concatenate; `sources`, `follow_ups`, `done`, `failed` set their fields; the input state is unchanged.
  - `useLiveAnswer` with a fake `EventSource`: `does not open a stream for a finished answer`; opens one for a writing answer and closes it after `done`; closes on unmount.
  - `useAsk` puts the question and the writing answer in the chat cache.
- [ ] **Step 2: Run them; they fail.**
- [ ] **Step 3: Implement.** Add the contract checks; `npm run typecheck` proves the types match the regenerated schema.
- [ ] **Step 4: Run the frontend checks; all pass.**

### Task 8: The chat page

**Files:**
- Create in `frontend/src/features/learn/chat/`: `ChatPage.tsx`, `components/PostStrip.tsx`, `components/Exchange.tsx`, `components/Steps.tsx`, `components/AnswerText.tsx`, `components/Composer.tsx`, `components/Starters.tsx`
- Modify: `frontend/src/app/router.tsx` (route `daily-read/:postId/chat` above `daily-read/:postId/:kind`, lazy like the others)
- Test: `frontend/src/features/learn/chat/__tests__/ChatPage.test.tsx`, `frontend/src/features/learn/chat/__tests__/AnswerText.test.tsx`

**Interfaces:**
- Consumes: Task 7 hooks.
- Produces: `AnswerText({ text, sources }: { text: string; sources: ChatSource[] })` renders paragraphs, `1.` and `-` lists, fenced code blocks, inline code, and `[n]` marks as superscript links to source n, all as React elements (no `dangerouslySetInnerHTML`).
- Layout and copy: as the spec's "The chat page (layout B)". Exact strings: `Ask anything about this post`; `I'll answer from the post first, and search the web when it doesn't say.`; `Start with`; `You asked`; `Sources`; `Ask next`; placeholder `Ask about this post, or ask for something practical` (`Ask a question` under 768px); button `Ask`; hint `Answers come from the post and the web, with links. {n} questions left today.` (`1 question`); at 0: `You've asked today's questions. You can ask more from {time}.`; `Start over`; the dialog `Start this chat over?` / `Your questions and answers here will be deleted.` / buttons `Start over` and `Keep it`; failed `This answer didn't finish. Ask again.`; folded steps `Answered from the post`, `Used the post and 1 web page`, `Used the post and {n} web pages`; step labels `Reading the post`, `Searched the web for "{query}"`, `Reading {host}`.
- Accessibility: the streaming text is `aria-hidden`; a visually hidden `aria-live="polite"` region announces each finished step and the whole answer once done.

- [ ] **Step 1: Write the failing tests:**
  - A new chat: the heading, 4 starter chips; tapping one calls the ask mutation with its text.
  - Writing: the steps with a spinner on the unfinished one; the box and chips disabled.
  - Done: source links open in a new tab with `rel="noreferrer"`; the follow-up chips on the latest answer only; the steps folded to `Used the post and 2 web pages` and opened by clicking.
  - Failed: the exact message and an `Ask again` button that re-asks the question.
  - Limit reached: the box disabled and the reset message.
  - Start over: the dialog, then the mutation on confirm.
  - `AnswerText`: lists, code block, citations as links; `renders HTML as text and wraps long links` (`<img src=x onerror=alert(1)>` shows as text; a 200-character URL has `break-words`).
- [ ] **Step 2: Run them; they fail.**
- [ ] **Step 3: Implement.** Follow DESIGN.md: the post strip is the `panel-pink` panel; exchanges divide on `rule-dots`; questions use the headline face at 750; chips are choice chips; the box sits under a 3px teal rule, sticky at the foot (above the phone tab bar under 1024px).
- [ ] **Step 4: Run the frontend checks; all pass.**

### Task 9: Ways in, and the Chats tab

**Files:**
- Create: `frontend/src/features/learn/components/ChatsList.tsx`
- Modify: `frontend/src/features/learn/components/PostActions.tsx`, `frontend/src/features/learn/PiecePage.tsx:236-245`, `frontend/src/features/learn/tabs.ts`, `frontend/src/features/learn/components/LearnTabs.tsx`, `frontend/src/features/learn/LearnPage.tsx`
- Test: `frontend/src/features/learn/__tests__/PostActions.test.tsx` (or the existing row test), `frontend/src/features/learn/__tests__/LearnPage.test.tsx`, `frontend/src/features/learn/__tests__/PiecePage.test.tsx`

**Interfaces:**
- Consumes: `chatPath`, `useChats` (Task 7); `Post.has_chat`.
- Produces: `LearnTab = "today" | "saved" | "chats"`; `ChatsList({ chats }: { chats: ChatRow[] })`.
- Copy: row action `Ask` (MessageCircle icon), or `Your chat` when `has_chat`; explainer page outlined button `Ask about this post`; tab `Chats` with its count; row meta `{source}. {n} questions, last {when}` (`1 question`; `when` is `today at 16:30`, `yesterday`, or `16 Dec`); `You asked` before the last question; `Continue` with an arrow; empty state `Your chats show here. Tap Ask on any post to start one.`

- [ ] **Step 1: Write the failing tests:** the row action and its two labels and link; the explainer button's link; the Chats tab, its rows newest first with the meta line, the whole row a link to the chat; the empty state.
- [ ] **Step 2: Run them; they fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the frontend checks; all pass.**

### Task 10: End to end, docs and checking the real thing

**Files:**
- Create: `e2e/tests/learn-chat.spec.ts`
- Modify: `docs/features/11-learn.md` (a Chat section: limits, search share, retention, purposes), `.gitignore` (`.superpowers/`)

- [ ] **Step 1: Write the e2e test**, set up as `e2e/tests/learn.spec.ts` is: from a post row tap `Ask`, tap a starter, see an answer with a `Sources` link, go back, open `Chats`, see the row, `Continue`, see the same answer.
- [ ] **Step 2: Run it; it passes** (`npx playwright test tests/learn-chat.spec.ts` in `e2e/`).
- [ ] **Step 3: Write the docs section and the `.gitignore` line.**
- [ ] **Step 4: Check the real thing.** `docker compose up -d --build`; at http://localhost:8400 (demo / Tailr-demo-2026) open a real post's chat and ask one question the post answers and one that needs the web; confirm steps, streaming, sources and follow-ups; leave mid-answer and come back. Screenshot the chat page, the Chats tab and a post row at 1440, 1024, 768 and 390, light and dark, and fix what they show.
- [ ] **Step 5: Run the backend and frontend checks one last time; all pass. Report to the owner and wait for "commit".**
