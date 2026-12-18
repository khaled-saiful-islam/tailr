# Learn: API contract (v1)

Shared by the backend and frontend builds. Design: `2026-12-16-learn-page-design.md`.
All routes under `/api/v1/learn`, signed-in only (`CurrentUser`), JSON, existing error envelope.

## Enums

| Name | Values | Shown as |
|---|---|---|
| `Label` | `just_released`, `worth_learning`, `hot`, `becoming_standard`, `cutting_edge` | Just released · Worth learning · Hot right now · Becoming standard · Cutting edge |
| `Depth` | `new`, `using`, `building` | New to AI · Using AI at work · Building with AI |
| `Language` | `en`, `ms` | English · Bahasa Malaysia |
| `NotForMeReason` | `not_my_field`, `too_basic`, `too_advanced`, `already_know` | Not my field · Too basic · Too advanced · Already know it |
| `PieceKind` | `explainer`, `lab` | 5-min explainer · 30-min lab |
| `PieceStatus` | `writing`, `ready`, `failed` | |
| `EditionState` | `ready`, `building`, `empty`, `needs_setup` | |
| `ToolCost` | `free`, `free_tier`, `paid` | Free · Free plan · Paid |

## Shapes

```
ProfessionGroupOut { key: str, label: str }

LearnSettingsOut {
  depth: Depth, depth_guessed: bool,
  topics: str[],                      # up to 20, each up to 40 chars
  language: Language,
  groups: ProfessionGroupOut[],       # 1–2; first = the job they want, second = current field
  groups_guessed: bool,
  has_profile: bool
}

LearnSettingsUpdate {                 # every field optional; omitted = unchanged
  depth?: Depth, topics?: str[], language?: Language,
  groups?: str[]                      # 1–2 group keys, order kept
}

SourceLinkOut { name: str, url: str }

PostOut {
  id: uuid, title: str, url: str, source_name: str,
  published_at: datetime | null, found_at: datetime,
  label: Label,
  summary: str | null,                # three plain sentences at the reader's depth + language
  why: str,                           # "7 of the jobs you want ask for LLM APIs" / "Because you follow spreadsheets"
  big: bool,                          # added during the day as a big update
  saved: bool,
  other_sources: SourceLinkOut[]      # same story elsewhere; official source is `url`
}

EditionOut {
  state: EditionState,
  date: date | null,                  # the edition's local date
  picked_for: str,                    # "a Staff Nurse who uses AI at work"
  next_edition_at: datetime | null,
  posts: PostOut[],                   # ranked; big updates first among the day's additions
  settings: LearnSettingsOut
}

ExplainerContent {
  what_it_is: str, why_it_matters: str,
  example: { field: str, text: str }, # an illustration from the reader's field, shown labelled "Example"
  key_points: str[]                   # 3–5
}

LabContent {
  goal: str,
  you_need: { tool: str, cost: ToolCost, note: str | null }[],
  steps: { title: str, detail: str, code: str | null }[],   # 3–6
  check: str[],                       # 3–5 "check your result" items
  interview: str                      # how to talk about this in an interview
}

PieceOut {
  id: uuid, post_id: uuid, kind: PieceKind, status: PieceStatus,
  error: str | null,
  title: str, minutes: int,           # 5 or 30
  content: ExplainerContent | LabContent | null,   # null unless ready
  sources: SourceLinkOut[],
  checked_on: date | null,
  group_label: str, depth: Depth, language: Language
}
```

## Routes

| Method & path | Body | Returns | Notes |
|---|---|---|---|
| `GET /learn/today` | | `EditionOut` | If eligible and no edition for today yet, starts building in the background and returns `state: "building"` (frontend polls every 3 s). `needs_setup` when there is neither a profile nor search settings. `empty` when built but nothing passed the bar. |
| `GET /learn/saved` | | `{ posts: PostOut[] }` | Newest saved first. |
| `GET /learn/groups` | | `ProfessionGroupOut[]` | The fixed list (~40). |
| `PUT /learn/settings` | `LearnSettingsUpdate` | `LearnSettingsOut` | Changing depth, groups or language does not rebuild today's edition; it applies from the next one. 422 on unknown group key or more than 2 groups. |
| `PUT /learn/posts/{post_id}/saved` | | 204 | Idempotent. |
| `DELETE /learn/posts/{post_id}/saved` | | 204 | Idempotent. |
| `POST /learn/posts/{post_id}/not-for-me` | `{ reason: NotForMeReason \| null }` | 204 | Removes it from the person's edition and lowers similar posts. |
| `POST /learn/posts/{post_id}/pieces` | `{ kind: PieceKind }` | `PieceOut` | 200 with `ready` when a shared copy exists for (post, kind, first group, depth, language); otherwise 202 with `writing` and the work starts as background work (shows in "Working on it"). |
| `GET /learn/pieces/{piece_id}` | | `PieceOut` | Frontend polls every 1.5 s while `writing`. |
| `POST /learn/pieces/{piece_id}/report` | `{ note: str \| null }` (≤ 500) | 204 | Hides that piece for the person; stored for review. |

Notifications: kind `learn.big_update`, title is the post title, link `/learn`.

Audio (▶ play) is the browser's built-in speech in v1: no backend route.

## v2 additions (2026-12-18, user feedback round)

```
PostOut += new: bool                  # added to the person's edition after they last opened
                                      # Learn (learn_settings.seen_at); always false in Saved

LearnNewsOut {                        # for Home and the Learn badge in the menu
  state: EditionState,                # today's edition; never starts a build
  total: int,                         # posts in today's edition (not dismissed)
  unseen: int,                        # of those, added after seen_at (all of them if never seen)
  posts: PostOut[]                    # up to 3: unseen first (newest first), then by rank
}

LearnAudio: audio/mpeg bytes
```

| Method & path | Body | Returns | Notes |
|---|---|---|---|
| `GET /learn/news` | | `LearnNewsOut` | Cheap; never builds. `needs_setup` with zeros when there is no settings row. |
| `POST /learn/seen` | | 204 | Sets `seen_at = now`. No settings row: no-op 204. |
| `POST /learn/refresh` | | `TaskOut` (202) | Background kind `learn.refresh`, title "Checking for new posts", link `/learn`. Asking again while one runs returns the running one. 6 an hour per person (429, plain message). Result `{ "added": int }`. |
| `GET /learn/posts/{post_id}/audio` | | `audio/mpeg` | "{title}. {summary}" read aloud in the person's depth and language. 404 when the person doesn't have the post or there's no summary yet. |
| `GET /learn/pieces/{piece_id}/audio` | | `audio/mpeg` | A ready explainer read aloud: title, what it is, why it matters, the example, key points. 404 for a lab, a piece not ready, or one the person can't see. |

Audio: ILMU `/audio/speech` (`LEARN_TTS_MODEL=ilmu-tts-v2.1`, `LEARN_TTS_VOICE=marin`), cached in
`learn_audio` keyed by what was read (post + depth + language, or piece) and the voice, shared
by everyone, deleted with its post. Cache hits are free; new audio is limited to 60 an hour per
person (429). A failed call is a 502 with a plain message. `Cache-Control: private, max-age=86400`.
Only post titles, summaries and explainers are sent; nothing from a CV.

Refresh (`learn.refresh`):
1. Stage "Checking the sources": the shared collect + process, skipped when one finished less
   than `LEARN_REFRESH_MIN_MINUTES` (10) ago. A Redis lock makes the hourly run and refreshes
   wait for each other instead of collecting twice at once.
2. Stage "Picking what's new for you": no edition today (or not built yet) → build it now;
   otherwise add up to `LEARN_REFRESH_MAX` (5) posts this person hasn't been shown, above the
   bar, to today's edition (not big; summaries written first).

Other changes:
- "Not for me" is permanent everywhere: it also un-saves, and Saved never lists dismissed posts.
- Edition order: big updates (newest first), then posts added later in the day (newest first),
  then the morning set by rank.
- Explainer and lab background work links to `/learn/{post_id}/{kind}` (the piece's own page).
