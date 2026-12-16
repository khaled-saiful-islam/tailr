# Accounts: sign up, sign in, admin

**Status:** shipped in M0.

## What users see

- **Sign up** (`/sign-up`): full name, email, password (8+ characters) with a live strength
  meter. The browser's time zone is saved, so the daily job search runs at your morning. On
  success you land on Home.
- **Sign in** (`/sign-in`): email *or* username, and password. Show/hide password. Errors are
  specific but never reveal whether an account exists.
- **Home** (`/`): until your profile and job preferences exist, a three-step **Get started**
  (add your CV, tell Tailr what job you want, see your jobs). Each step is a link to its page,
  whatever its status, so any step can be done first. Beside **Upload your CV**, **No CV? Type
  it in** opens the profile builder: a name, the job you do or want and a few skills are
  enough to start. Step 1 counts as done once anything is saved to the profile; if the search
  was set up first, saving the profile finishes setup.
- **Account menu** (bottom of the side rail; the avatar on phones): Account settings, Admin
  (administrators only), **Appearance** (Light, Dark or Match my device) and Sign out
  (see [settings](09-settings-admin.md)).

Sign-in and sign-up are the folder's cover: Tailr's promise ("Jobs that fit you. And an
application written for each.") beside the form, three steps (Find, Measure, Write) under it,
and the form on a sheet whose folder tabs switch between **Sign in** and **Create account**.
It explains the product before anyone signs up.

## Limits and the demo account

- Sign-in: 10 attempts per address and identifier every 15 minutes (`rate_limited`).
- Anything that checks your current password (changing it, deleting the account): 5 tries
  per account every 15 minutes, so a stolen session can't guess it.
- The shared demo account (`is_demo`, see [the demo](09-settings-admin.md#the-demo-make-demo))
  can't change its password (`demo_account`), sign other devices out, be deleted, or be made
  an administrator, so the next visitor finds it as you did.

## Default admin

On every start the backend makes sure an admin exists:

| Setting | Default |
|---|---|
| `SEED_ADMIN_USERNAME` | `admin` |
| `SEED_ADMIN_PASSWORD` | `admin` |
| `SEED_ADMIN_EMAIL` | `admin@tailr.local` |

The admin has `role = "admin"`. **Production refuses to start while the password is `admin`.**

## API

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/v1/auth/register` | Create an account and sign in (201) |
| `POST` | `/api/v1/auth/login` | Sign in with `{identifier, password}` |
| `POST` | `/api/v1/auth/logout` | End this session |
| `GET` | `/api/v1/auth/session` | `{user}` or `{user: null}` |
| `GET` | `/api/v1/auth/me` | The signed-in user (401 if none) |
| `PATCH` | `/api/v1/auth/me` | Update name, time zone, theme, palette, digest, onboarding step |
| `POST` | `/api/v1/auth/password` | Change password; signs out other devices |
| `GET` | `/api/v1/auth/sessions` | Where you're signed in (device, address, last active) |
| `POST` | `/api/v1/auth/sessions/sign-out-others` | Sign out every other device |

Error codes: `email_taken` (409), `bad_credentials` (401), `rate_limited` (429),
`validation_error` (422), `bad_origin` (403), `demo_account` (403).

## Data

`users`: email (unique), username (unique, optional), role, name, password hash (Argon2id),
time zone, theme (`system`, `light`, `dark`), palette (kept for old accounts, no longer used),
onboarding step, digest preference, AI switch and daily allowance, flags (`is_active`,
`is_demo`).
`sessions`: SHA-256 of the token, expiry, last use, user agent, IP. Expired sessions are purged
nightly at 03:17 UTC by `auth.purge_expired_sessions`.

## Tests

`backend/tests/integration/test_auth.py`: registration, validation, duplicates, sign-in by
email and username, vague errors, rate limiting, admin seeding (idempotent), profile updates,
password change, origin check, session endpoint, health.
