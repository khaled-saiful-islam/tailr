# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Job seekers in Malaysia (then the region) who apply to several roles a week and lose hours
rewriting the same CV. Confirmed 2026-12-16: the audience is any job seeker, not only tech or
mid-level professionals; the demo persona (Nur Aina Rahman, Senior AI Engineer, Kuala Lumpur) is
one example, not the target. Which segments to prioritise beyond that is undecided.

Typical scene: checking new jobs in the morning on a phone or laptop, then sitting down to
prepare and send one or two applications.

## Product Purpose

Tailr finds jobs that match a person's CV and prepares an application written for each one.
It searches LinkedIn and JobStreet every morning, scores each job's match, and for a chosen job
writes a CV, cover letter, screening answers and interview prep from the person's real
experience. The person applies themselves and tracks every application in one place.

Success: the person spends their time on the right jobs and sends better applications with
less rewriting.

## Positioning

- **Truth-locked tailoring:** every generated line traces to a fact in the person's profile;
  unsupported claims are flagged. Competitors invent experience.
- **Never applies on your behalf.** Tailr prepares; the person decides and applies.
- **Explainable match:** a % match with a breakdown (skills, job title, experience, location and
  work mode, pay) and what is missing.

## Operating Context

The daily loop: morning search → pick jobs → prepare the application → apply on the job site →
track, follow up, prepare for interviews. Background work (searches, CV reading, AI writing)
runs while the person keeps using the app, with notifications when done. English and Bahasa
Malaysia. Every screen must work on phones.

## Capabilities and Constraints

- Screens: Home, Jobs, a single job, Applications (board + per-application page), Preferences,
  Profile (My profile / My CV / My website), Settings, Admin, sign-in and sign-up.
- My CV renders in five print designs; My website (public at `/p/<handle>`) in five designs.
  These are the user's documents, separate from the app's own identity.
- Stack: React 19, Vite, TypeScript, Tailwind 4, Radix primitives, Motion, TanStack Query.
- Words follow `docs/ux-language.md` (internal names: brief, radar, kit).
- Decided 2026-12-16: the app moves to one visual identity in light and dark; the four
  user-selectable colour palettes are to be removed.

## Brand Commitments

- Name: **Tailr**.
- The **tape-measure match gauge** (FitTape) stays as the product's signature. Its drawing may
  change; the idea stays.
- The logo is not binding and may be redrawn.

## Evidence on Hand

- Demo account with fixed data (`make demo`): 11 jobs, 2 prepared applications, 8 applications
  on the board. All companies and people in it are fictional.
- README screenshots in `docs/screenshots/`.
- No real testimonials, customer names, usage numbers or press. Do not invent them.

## Product Principles

1. Truth over polish: never show or generate a claim the person's profile cannot back.
2. The person stays in control: Tailr prepares and suggests; it never acts for them.
3. Say what to do next: every screen points at the one action that matters now.
4. Easy before complete (confirmed 2026-12-16: some features feel too complicated). Fewer
   choices, fewer steps, fewer things on screen at once; advanced options stay out of the way
   until asked for.
5. Plain words, no jargon; text wraps, never truncates.

## Accessibility & Inclusion

WCAG 2.2 AA; axe checks run in the e2e suite. Light and dark. Works at 390px wide.
