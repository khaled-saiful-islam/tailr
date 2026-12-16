---
version: 1
slug: "frontend-src-app-layouts-appshell-tsx"
primary_target: "frontend/src/app/layouts/AppShell.tsx"
related_targets: ["frontend/src/features/today/TodayPage.tsx","frontend/src/features/brief/JobsPage.tsx","frontend/src/features/brief/JobDetailPage.tsx","frontend/src/features/tracker/TrackerPage.tsx","frontend/src/styles/index.css"]
---

## Scope

The signed-in app: shell, Home, Jobs, a single job, Applications (board + one application), Profile (My profile, My CV, My website editors), Search settings (today's Preferences), Settings, plus sign-in and sign-up. Mode: Operate. The public website (`/p/<handle>`) and CV designs are the user's documents and are out of scope.

## Audience and task

Any job seeker in Malaysia, on a phone in the morning or a laptop when preparing an application. Task per visit: see what is new, act on what needs them, prepare and send one application, keep the board current. Brief constraint from the user: easy to use; several features feel too complicated today. Each screen leads with one action; advanced options hide until asked for.

## Chosen direction

The Application Folder (decision round 2026-12-16, code-led; chosen sketch `.impeccable/mocks/decision/assigned.html`). Memorable moment: marking an application sent lands a violet date stamp on its row.

## Confirmed cuts (2026-12-16)

- Menu: four areas (Home, Jobs, Applications, Profile); Preferences becomes Search settings under Jobs; the task tray shows only while work runs; theme lives in the account menu.
- Home: one fact headline, one button, Needs you now + Best matches, a one-line This week.
- Jobs: New / Saved / All tabs; two-line rows on the tape; job page side column is the tape plus one button, breakdown and ad folded.
- Applications: one list grouped by stage with a Move-to-next button per row; drag between groups on wide screens.
- Profile: My CV is one preview-led screen with a design row and one Improve button; Search settings shows three fields, the rest under More options.

## Unresolved

- None blocking. Sign-in and sign-up join the folder world (pressboard panel, drawn folder rows).

## Direction contract

THESIS: Every application is a folder you keep: tabbed by stage, stamped when sent, always in order. Refuses the category default of a grey sidebar, floating white cards with soft shadows, pills everywhere and a greeting hero.

OWN-WORLD: Pressboard-blue rail (#22385c) on a cool bond-white ground (#f5f6f4), ink #1b2230. Index-tab hues at full strength, each owned by an area and a stage: tape yellow #f2c230 (Home, Preparing), green #2f9e5b (Jobs, Offer), violet #5b3fa8 (Applications, Sent), orange #e8743b (Profile, Interview), grey #8a94a6 (Saved). Archivo variable: condensed 72% at 800 for headlines and tab labels, normal width for UI and body. Tabular figures right-aligned. Rows on hairlines, no cards or shadows. One mark grammar: tab = stage, stamp = sent, strike = not interested.

STORY: The visitor sees at once what is new and what needs them, trusts the match because the tape measures it, does the one next thing, and leaves with their folder in order.

FIRST VIEWPORT: Home at 1440: 240px rail, active item a full-hue tab breaking into the page, an 8px band of that hue across the page top. Date in small condensed caps, then a 76px condensed fact headline ("4 new jobs today."), one lede line, one primary button plus one quiet text action. Below, on a 12-column grid: Needs you now (cols 1–7, rows with stage tabs, one action each) and Best matches (cols 8–12, tape gauges, % right-aligned). Phone: the rail becomes a bottom tab bar keeping the hues.

FORM: The Application Folder, rank 4 of 7 on the ordered list; seed: 7d77275e2809e989.

Raises: each area owns one full-strength hue (from Acetate Tab Manual); one mark grammar for state (Convention Catalog); strict 12-column grid (Crouwel Grid); tabular figures right-aligned (Mixtape J-card); match carried only by the tape's length (Star Atlas); hierarchy by scale, not boxes (Variable Specimen).

Signature interaction and motion: marking sent stamps the row (scale 1.15→1, rotate −7°, 180ms, ink settles); stage change slides the row's tab to its new hue; route change runs the hue band across the page top. Nothing else animates. Reduced motion: instant.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
