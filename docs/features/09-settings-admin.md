# Settings, admin and the demo

**Status:** shipped in M9.

## Account settings (`/settings`, from the account menu)

**You**, **Preferences** and **Password** are always open; the rest sit under **More
options**.

| Section | What it does |
|---|---|
| **You** | Your name. (Your CV and portfolio use the name in your profile.) |
| **Preferences** | Time zone (searchable, Kuala Lumpur first), which decides when the daily job update runs and how days in a row are counted. **Appearance**: Light, Dark or Match my device (see below). **Email me my daily job update**. All saved as you change them. |
| **Password** | Change your password (signs out every other device). |
| **More options** › **Where you're signed in** | Each device ("Chrome on macOS"), its address and when it was last active, with **Sign out everywhere else**. |
| **More options** › **AI use** | Today's AI use against your daily allowance (a rolling 24 hours), the number of AI requests, and a clear note if an administrator has switched AI off for you. |
| **More options** › **Your data** | **Download my data**: one JSON file with your account (including theme), profile, imports, search settings, job searches, jobs (matches), applications you prepared (kits, including interview plans and practice), CV, portfolio and its messages, pictures (by address), Applications, weekly goal, days you checked your jobs, notifications and AI use. Never passwords or session secrets. **Delete my account**: asks for your password, then removes everything, including stored pictures, imported CV files and preview images. Anonymous AI usage counts are kept for billing. |

A shared demo account (`is_demo`) can't change its password, sign others out or be
deleted, so the next visitor finds it as you did; the page says so.

## Appearance

**Appearance** sits in the account menu (the avatar at the foot of the side rail, or top
right on phones) and in Account settings › Preferences.

- Theme: **Light**, **Dark** or **Match my device**. There is one colour identity; the
  four palettes (Classic, Lagoon, Orchid, Fern) were removed in the folder redesign
  (2026-12-16). The account's `palette` field is still accepted but ignored.
- The choice is saved to your account (`theme` on `PATCH /auth/me`), so it follows you to
  every device and is applied on sign-in. Before the first paint, `index.html` sets
  `data-theme` from the last choice on this device, so there's no flash.
- Every text colour meets WCAG AA (4.5:1) on the page and surface colours in light and
  dark.

## Admin (`/admin`, administrators only)

Visible in the side rail and the account menu for administrators; everyone else sees
"This page is for administrators", and every admin API answers 403 `admin_only`.

- **Overview**: people (active and new this week), disabled accounts, AI tokens and calls
  in the last 24 hours (with failures), the default daily allowance, AI tokens per day for
  14 days, what the AI did in the last 30 days (tailoring, fit reviews, reading job ads,
  CV edits, ...), and **job-site health** for the last 24 hours: searches, failures,
  searches that found nothing, the last success and the last error, marked Healthy, Worth
  a look or Failing.
- **People**: search by name, email or username; filter All, Disabled, AI off, Admins; each
  person's status, last sign-in, AI use in 24 hours against their allowance, and 30 days.
- **One person** (a sheet): their AI use by purpose and per day, their applications, kits,
  matches and signed-in devices, and the switches:
  - **Account active**: turning it off signs them out everywhere at once, and they can't sign in until it's back on.
  - **AI features**: off stops every AI feature for them (tailoring, drafting, reviews, CV edits).
  - **Daily AI allowance**: their own token limit, or the default (`AI_DAILY_BUDGET_TOKENS`, 1.5M). 0 means no limit.
  - **Make admin** / **Remove admin**.

Administrators can't switch off, demote or turn off AI for their own account. The AI client
checks the switch and the allowance before every call (`ai_disabled`, `ai_budget`).

## The demo (`make demo`)

Builds a complete account from fixed data, with no AI and no job-site calls, so a fresh
install shows every feature: sign in as **`demo`** / **`Tailr-demo-2026`** (set
`SEED_DEMO_PASSWORD`; production refuses the default).

It holds a senior AI engineer's profile, search settings, today's job search, 11 jobs over
the last few weeks (so Market Pulse is ready; saved ones stay past 14 days), two
truth-checked prepared applications (the Teratai Bank one with a full interview plan:
pitch, questions of every kind with cited stories, questions to ask, checklist), a shared
CV (`/cv/demo`), a published portfolio with case studies, pictures, testimonials and a
message (`/p/demo`), eight applications across every stage (a follow-up due, an
interview, an offer), a weekly goal, a five-day streak and notifications. Running it again
rebuilds it from scratch (`app/scripts/seed_demo.py`, `demo_*.py`).

## Quality checks for hand-over

- `make e2e`: Playwright in Docker against the running stack (`make up && make demo`
  first), on a desktop and a phone (22 tests):
  - visitors: sign-in, a public portfolio and a case study, a shared CV, a missing address
    (404);
  - the daily loop: Home (today's jobs, Needs you now, this week); a job's match, then
    Applications and an application's page (its **Change** stage menu and what to do
    now); a prepared application with its breadcrumb, four steps and How it's written;
    profile, My CV, My website, search settings and account settings; search settings
    never searching on their own, only on **Check**;
  - admin: the panel, and that others are kept out.

  No page may scroll sideways, and axe finds no serious or critical WCAG 2.2 AA problems
  on sign-in, Home, Applications, an application's page, Your application,
  settings, admin and a public portfolio.
- Every app page was checked at 1440, 1024, 768 and 390 pixels, light and dark, for
  sideways scrolling and words split across lines.

## API

| Method | Path | What it does |
|---|---|---|
| GET / PATCH | `/api/v1/auth/me` | Your account; change name, time zone, theme, email digest |
| POST | `/api/v1/auth/password` | Change your password |
| GET | `/api/v1/auth/sessions` | Where you're signed in |
| POST | `/api/v1/auth/sessions/sign-out-others` | Sign out every other device |
| GET | `/api/v1/account/usage` | Today's AI use and allowance |
| GET | `/api/v1/account/export` | Download everything (JSON) |
| DELETE | `/api/v1/account` | Delete your account (`password`) |
| GET | `/api/v1/admin/overview` | Usage, people and job-site health |
| GET | `/api/v1/admin/users` | People (`q`, `status`, `limit`, `offset`) |
| GET / PATCH | `/api/v1/admin/users/{id}` | One person; switch the account or AI, set the allowance or role |

## Code

- Backend: `app/modules/account/` (usage, export, delete), `app/modules/admin/`,
  `app/modules/auth/` (devices, sign out others, palette), `app/ai/client.py`
  (`allowance`, `enforce_daily_budget`, and `reserve`/`release`, which hold an estimate in
  Redis while a call runs so parallel calls can't overshoot the allowance),
  `app/scripts/seed_demo.py` and `demo_*.py` (`demo_interview.py` writes the interview plan).
- Frontend: `src/features/settings/` (`useAppearance.ts`, `components/AppearancePicker.tsx`),
  `src/app/layouts/AccountMenu.tsx` (Appearance in the account menu),
  `src/app/appearance.ts`, `src/features/admin/`.
- End-to-end: `e2e/` (Playwright and axe).
