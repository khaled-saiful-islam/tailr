# Learn: a personal daily edition for the AI world

> 2026-12-19: the 30-min lab was removed and posts gained read marks; see `docs/features/11-learn.md` and the v3 section of the API contract.

Design, 2026-12-16. Status: draft for approval.

## Intent and why

AI changes every week. People can't tell what was just released, what is worth learning,
what is hype, what is becoming standard, and what is still experimental. This is true for AI
engineers and equally for nurses, accountants, marketers and students. The owner's words: a
page "only for you" that helps you "get yourself ready for the AI world", from experienced
developers to complete beginners, with strong, wide search running every day and every hour.

Tailr is the right home for it: it already knows each person's profession, skills and level
(their CV), the roles they want (Search settings), and what employers ask for in real
Malaysian job ads (`momentum/pulse.py`, shown as "What employers ask for"). No free news feed
can say "learn this: 7 of the jobs you want now ask for it". That link from news to the jobs
you want is the whole point of building this inside Tailr. A general AI news reader bolted on
would compete with free products (daily.dev, The Rundown, TLDR AI) and dilute Tailr.

## Decisions made with the owner

1. A separate, personal page inside Tailr (not a separate app).
2. Every post has a summary with a play button, and four actions: **5-min explainer**,
   **30-min lab**, **Save**, **Not for me**.
3. A 30-min lab is a guided exercise in the person's own tools; Tailr gives steps and never
   runs anything.
4. A **daily edition** (a finished set each morning), plus **big updates** added during the
   day; not an endless feed.
5. **Every profession from day one**; weak posts are dropped rather than padding the edition.
6. Build approach **A: one shared pool, ranked per person** (see Approaches).
7. The design and UI must be world-class, in Tailr's existing visual world.
8. **Only posts with something to learn or try** enter an edition (no funding rounds or pure
   policy news), so all four actions always work on every post.
9. **Search budget: "Mixed"**: one deep web search a day per profession group, plus a light
   check every hour for big updates; about USD 60 to 300 a month in search fees
   (vendor-reported prices, to verify), AI writing on ILMU extra.
10. **Career changers follow both fields**: the job they want first, their current field
    second (at most two profession groups per person).

## Goals

- Each morning, a person gets about 10 posts chosen for their profession, level and topics,
  readable in about 10 minutes, each saying plainly why it is for them.
- Every post is sorted into exactly one of five labels (the owner's five questions):
  **Just released**, **Worth learning**, **Hot right now**, **Becoming standard**,
  **Cutting edge**.
- A person can go from "what is this?" (summary, explainer) to "I've tried it" (lab) without
  leaving Tailr.
- It works for beginners and experts, in English and Bahasa Malaysia.

## Non-goals (v1)

- No endless feed, no infinite scroll, no social features (comments, likes, sharing).
- No running code or hosting sandboxes for labs.
- No changes to the CV or profile from labs in v1 (see Later).
- No X (Twitter) or Reddit as sources: X charges for every request with no free tier for
  new developers; Reddit requires a signed contract for commercial use and now approves each
  new API client.
- No email digest in v1.

## Anti-goals (failure even if it works)

- It becomes another firehose that adds to the overwhelm it was meant to fix.
- It invents things. Tailr's promise is truth-locked (ADR 0003): a summary, explainer or lab
  that states something its sources don't support, or a lab that doesn't work, breaks trust in
  the whole product.
- It makes Tailr harder to use. The owner asked this year to make the app simpler; the page
  must be as calm as Home.
- It costs more per person than the job search itself.

## What the person sees

### The page

A fifth area in the menu. My call for the name: **Learn** (plain word, per
`docs/ux-language.md`). It takes its own area hue (a new token; the five existing hues each
already mean something, per DESIGN.md "One Hue One Meaning").

Structure, Home's pattern: one fact headline, one line under it, then the edition.

```
Learn                                                     [ Today ] [ Saved ]

8 things for you today.
Picked for a Staff Nurse who uses AI at work. Next edition tomorrow 7:00 am.

BIG UPDATE · JUST RELEASED                         Example source · 2 hours ago
A new free AI model that reads medical images
▶ 0:45  Three or four plain lines: the gist of the post, with its important facts.
Why you: 4 of the jobs you want mention AI tools for patient records
[ 5-min explainer ]  [ 30-min lab ]                     Save   Not for me
──────────────────────────────────────────────────────────────────────────
WORTH LEARNING                                     Example source · yesterday
...
```

The look (layout, type scale, motion) follows DESIGN.md and is explored as mocks the owner
picks from before it is built (first step of the plan), as was done for the folder redesign.

### A post

- **Label**: one of the five, as an index tab. **Big update** is a second mark, only on
  posts added during the day.
- **Title**, **source and date** (always shown, always linking out to the original).
- **Summary**: three or four plain sentences at the person's level, in their language: the
  gist of the post with its important facts, written once and shared. **▶ play** reads the
  summary aloud, without the title.
- **Why you**: one line. Preferred: a link to the jobs they want ("7 of the jobs you want ask
  for LLM APIs"), from job-ad skill counts. Fallback: their topic ("Because you follow
  spreadsheets"). Never a vague "Recommended for you".
- **Actions**:
  - **5-min explainer**: opens in place (a sheet or the post expanding; decided in the mocks).
    A short read at their level: what it is, why it matters to them, one example from their
    own field, sources at the end. Also playable.
  - **30-min lab**: a guided exercise in their own tools. Fixed shape: one-line goal; what you
    need (each tool marked free or paid); 4 to 6 steps; a "check your result" list; "how to
    talk about this in an interview". A developer gets code to run on their own machine; a
    beginner gets click-by-click steps in a free tool.
  - **Save**: keeps it in the **Saved** tab.
  - **Not for me**: removes it from the edition and lowers similar posts. My call: an
    optional one-tap reason (Not my field / Too basic / Too advanced / Already know it);
    skipping the reason is fine.

### The edition

- Built each morning at the same time as the person's daily job update (`radar/schedule.py`
  already computes their local morning). If the job update is paused or not set up, the
  edition comes at 7:00 am their time. My call.
- About 10 posts, ranked; fewer on a thin day. Every post must pass the quality bar (below).
- **Big updates**: Tailr checks the pool every hour; a post is added during the day only when
  it scores as a big update for the person's profession. My call: at most 2 per day per
  person. Each one rings the bell (existing notifications, a new kind such as
  `learn.big_update`).
- A post is never shown twice. 2026-12-20 (user feedback: read posts vanished the next
  day): earlier editions' posts stay on the page with their read marks until they are
  deleted, in today's sections after today's posts, a page of whole days at a time.
  **Save** keeps a post for good; unsaved posts are deleted 7 days after they were found.

### Settings

Nothing to fill in to start: profession, skills and level come from the CV, roles from Search
settings. Three choices on the page (not a separate settings screen), changeable any time:

- **How deep**: New to AI / Using AI at work / Building with AI. My call for the default: guess
  from the CV (an AI engineer starts at Building), shown so the person can correct it.
- **Topics**: pre-filled from the CV skills and wanted roles; add or remove.
- **Language**: English or Bahasa Malaysia for the content (summaries, explainers, labs,
  audio). The page's own labels stay in English like the rest of the app. My call.

A person without a profile yet sees a short line pointing to Get started; the page works from
Search settings alone if there is no CV.

## Content rules

- **One post per story.** The same release reported by five sites is one post; the official
  source (vendor blog, changelog, paper) is shown first, others listed under it.
- **Labels** are decided per post once, with a short reason kept for audits. A post may move
  label over time only by being re-assessed, never silently.
- **Truth**: summaries and explainers are written only from fetched source text. Labs are
  written from the post plus fetched official docs or quickstarts for the tools they use,
  which become cited sources; they are checked the way kits are (ADR 0003: citations, then
  rule checks, then an AI judge) and name versions and the date they were checked. Each
  piece states its sources and date; a claim the sources don't support is left out.
- **Examples from the person's field** (in explainers and labs) are illustrations, labelled
  as examples, never stated as facts. My call.
- **Report a mistake**: a small link at the foot of every explainer and lab (not a fifth main
  action) sends the item for review and hides it for that person. My call.
- **Something to learn or try**: a post enters an edition only if it supports a lab and an
  explainer (a tool, technique, practice or way of working). News with nothing to practise
  is dropped, however big.
- **Quality bar**: drop posts that are ads, listicles without substance, paywalled with no
  readable text, duplicates, or older than 7 days at collection (except labs on
  "Becoming standard" topics).
- **Copyright and terms**: store title, link, the source text needed to write the summary, and
  our own summary. Show our summary plus a link out; never republish the article. Respect
  robots.txt and each site's terms; no scraping behind logins or paywalls.
- **Privacy**: nothing from a person's CV is sent to search services. Searches are built from
  profession groups and topics shared by many people.

## How it's built (approach A)

### 1. Collect, every hour (shared, no person involved)

- **Feeds**: a curated list of RSS/Atom feeds (AI labs and major vendors' blogs and
  changelogs, plus profession publications), Hacker News (free public API), GitHub releases
  for a curated repo list, Hugging Face trending, arXiv (AI categories; shown only at the
  Building level).
- **Web search** (budget "Mixed"): once a day, a deep search set per profession group and
  its common topics; every hour, one light query per profession group to catch big updates.
  Shared by everyone in the group, through one web search service. Roughly 30,000 deep plus
  29,000 light searches a month at 40 groups; daily caps keep it inside the budget. Candidates in 2026 (vendor-reported, verify): Brave (own
  index, about $3 to $5 per 1,000), Tavily (about $8 per 1,000), Serper (about $1 per 1,000),
  Exa. Bing's search API was retired in August 2025 and Google's Custom Search closes to all
  on 1 January 2027, so neither is an option.
- Sources are plug-ins with one interface, like job sources (`modules/sources/base.py`,
  `docs/job-sources.md`), so adding one is a small, separate change.

### 2. Process each new post once

Deduplicate; fetch readable text; AI assigns label, profession groups, level and a big-update
score. Summaries are written lazily: only when a post first enters someone's edition, then
shared (per level and language). Audio is made on first play. My call, to keep cost down.
This AI work belongs to no person: it is charged to a system account with its own daily caps
(search calls and tokens), separate from each person's AI allowance. `ai_runs.user_id` is
already nullable.

### 3. Rank per person, every morning (and hourly for big updates)

Score the pool against the person's profile vector (reuse `matching/profile_vector.py`), their
topics, their level, their "Not for me" history, and job-ad skill demand for their wanted
roles. Take the top posts above the bar. Ranking is cheap (no AI per person).

### 4. Explainers and labs on demand

Written the first time anyone opens one, then cached and shared per
(post, profession group, level, language). Fresh generation counts against the opener's AI
allowance; cached ones are free. Runs as background work (`modules/background`) with the
existing "Working on it" pattern, since it takes seconds.

### Profession groups

Sharing (search sets, explainers, labs) needs a finite list. My call: a fixed list of about
40 profession groups (e.g. Software engineering, Data and AI, Nursing, Accounting, Marketing,
Teaching). Each person has at most two, decided with the owner: the group of the job they
want (from Search settings roles) first, and their current field (latest job title) second
when it differs, as for a nurse moving into data analysis. Mapped by AI, shown on the page,
correctable. Ranking weighs the wanted field first; explainers and labs use the first group's
cached version and examples. The exact list is the builder's to draft.

## Approaches considered

| | What | Why not / why |
|---|---|---|
| **A. Shared pool, ranked per person** (chosen) | Collect hourly once for everyone, process each post once, rank per person | Cost grows with posts, not people; hourly big updates possible; same shape as Tailr's job search |
| B. A personal AI researcher per person | An AI agent searches the web for each person each morning | Most personal and quickest to prototype, but search and AI cost grow with every user, hourly big updates aren't feasible, and editions vary from run to run. (Correction: the AI allowance is about 1.5M tokens per person per day, not one shared budget, so B would not "run out at a few dozen users"; its problem is cost and consistency at scale.) |
| C. One search service only | Hourly searches per profession through one web search service, no own feeds | Fastest to ship, but misses developer-native sources (releases, papers) and depends on one vendor. A can start close to C and grow. |

## Constraints

- Existing stack: FastAPI modular monolith (ADR 0001), Postgres with pgvector, Redis, taskiq
  workers and schedules (`brief.dispatch_due` runs every 5 minutes), React 19 + Vite + TS,
  Tailwind 4, TanStack Query. AI through ILMU (OpenAI-compatible, `app/ai/client.py`) with
  per-person daily allowances.
- Visual and language rules: DESIGN.md, `.impeccable/design.json`, `docs/ux-language.md`
  (plain words; code may say `learn`, people never see internal names). Motion stays at the
  three moments unless the owner agrees otherwise.
- Project rules: tests first, 80% coverage, unit + integration + e2e with accessibility checks,
  `make` targets only, feature doc in `docs/features/`, check 1440/1024/768/390 in light and
  dark, never deploy unasked.

## Open items

1. **Text-to-speech for ▶ play.** Unknown whether ILMU offers it. Fallback: the browser's
   built-in read-aloud (free, voice quality and Bahasa Malaysia support vary by device). The
   builder confirms what ILMU offers before choosing.
2. **Shared AI cost on ILMU**: the search budget is decided (Mixed, about USD 60 to 300 a
   month); the builder measures the shared AI tokens in a trial and reports them before
   launch.
3. **Profession-specific feed list** beyond tech: drafted by the builder, reviewed by the owner.

## Left to the builder

The exact search service (after a trial on real queries), the database tables, the ranking
formula and its weights, the big-update threshold, the profession-group list, prompt wording,
source plug-in details, and the admin view of pipeline health and cost.

## Later (not v1)

- After a lab, an optional "Practised: …" note on the profile, added only if the person
  chooses (needs a profile document change).
- A one-line mention of the day's edition on Home.
- A weekly email of saved posts.
- More sources (YouTube transcripts, podcasts) once terms and quality are checked.

## Success (my proposal)

- Most people with the page open it on at least 3 mornings a week.
- At least one explainer or lab opened per edition, on average.
- "Not for me" taps fall over a person's first two weeks (ranking learns).
- No post with a missing or dead source link; no reported invented claims.
