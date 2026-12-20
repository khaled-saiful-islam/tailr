# Learn: API contract (v1, with v2, v3 and v4 additions below)

Shared by the backend and frontend builds. Design: `2026-12-16-learn-page-design.md`.
All routes under `/api/v1/learn`, signed-in only (`CurrentUser`), JSON, existing error envelope.

## Enums

| Name | Values | Shown as |
|---|---|---|
| `Label` | `just_released`, `worth_learning`, `hot`, `becoming_standard`, `cutting_edge` | Just released · Worth learning · Hot right now · Becoming standard · Cutting edge |
| `Depth` | `new`, `using`, `building` | New to AI · Using AI at work · Building with AI |
| `Language` | `en`, `ms` | English · Bahasa Malaysia |
| `NotForMeReason` | `not_my_field`, `too_basic`, `too_advanced`, `already_know` | Not my field · Too basic · Too advanced · Already know it |
| `PieceKind` | `explainer` (v3: `lab` is gone; asking for one is a 422) | 5-min explainer |
| `PieceStatus` | `writing`, `ready`, `failed` | |
| `EditionState` | `ready`, `building`, `empty`, `needs_setup` | |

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
  summary: str | null,                # the gist in 3–4 plain sentences, reader's depth + language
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

ExplainerContent                      # v3 shape: see "v3 additions"

PieceOut {
  id: uuid, post_id: uuid, kind: PieceKind, status: PieceStatus,
  error: str | null,
  title: str, minutes: int,           # 5
  content: ExplainerContent | null,   # null unless ready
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
| `GET /learn/pieces/{piece_id}/audio` | | `audio/mpeg` | A ready explainer read aloud (v3 order: title, gist, how it works, the example's situation, before and after, why it matters, key points, then "term: meaning" for each term). 404 for a piece not ready, or one the person can't see. |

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
- Explainer background work links to `/learn/{post_id}/explainer` (the piece's own page).

## v3 additions (2026-12-19: read marks, the explainer explains the post, no labs)

```
PostOut += source_kind: str           # feed | hn | github | hf | arxiv | web (more may come)
         + read: bool                 # this person read it (see below); false until then

LearnNewsOut += unread: int           # of today's posts (not dismissed), those not read yet

ExplainerContent {
  gist: str,                          # 3–5 sentences: what the post says, in its order, with
                                      # its key details and numbers from the source
  how_it_works: str,                  # 2–4 plain sentences
  example: {                          # an illustration, always shown labelled "Example"
    field: str,                       # the reader's field
    situation: str,                   # sets it up as made up: "Say you're a ... who ..."
    before: str,                      # how the task goes today
    after: str                        # how it goes with what the post describes
  },
  why_it_matters: str,                # 2–3 sentences, for the reader's field
  key_points: str[],                  # 3–5
  terms: { term: str, meaning: str }[]  # 0–4 words from the post a beginner may not know
}
```

| Method & path | Body | Returns | Notes |
|---|---|---|---|
| `POST /learn/posts/{post_id}/read` | | 204 | Sets `learn_user_posts.read_at` the first time; idempotent. 404 unless the post was shown to the person (a saved post always was). |

- A post is read when its explainer page opens, its original opens (the title, "Read the
  original", or another report under "Also on"), or listening to its summary starts. The
  frontend calls the route and marks today's, Saved and Home's caches at once, undoing the
  mark if the call fails.
- The explainer is written from the post's whole text (up to `learn_text_max_chars`) plus up
  to two other reports of the story (`other_sources`, read at writing time, cited in
  `sources`; discussion threads are skipped).
- Labs are gone: `kind: "lab"` is a 422, `learn.lab` work no longer exists, and the
  frontend sends `/learn/{post_id}/lab` to the explainer. Stored labs and old-shape
  explainers were deleted by migration `c7d2f4a8e915`.

## v4 addition (2026-12-20: earlier posts stay listed)

| Method & path | Body | Returns | Notes |
|---|---|---|---|
| `GET /learn/earlier?before=YYYY-MM-DD` | | `{ posts: PostOut[], next: date \| null }` | What editions before today showed (not put aside), read marks and all, back `learn_retention_days` (7). Whole days, newest first, each in its edition's order, at least 20 posts a page. `before` is the last page's `next`; `next` is null when there are no older days. Never builds. |

- The page adds these posts to today's sections, after today's posts; they never lead.
  Read, Save and "Not for me" update them in place like today's.
- `LEARN_RETENTION_DAYS` is now 7 (was 14).
