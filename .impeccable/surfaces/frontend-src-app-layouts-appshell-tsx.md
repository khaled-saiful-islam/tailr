---
version: 1
slug: "frontend-src-app-layouts-appshell-tsx"
primary_target: "frontend/src/app/layouts/AppShell.tsx"
related_targets: ["frontend/src/features/today/TodayPage.tsx","frontend/src/features/brief/JobsPage.tsx","frontend/src/features/tracker/TrackerPage.tsx","frontend/src/features/learn/LearnPage.tsx","frontend/src/styles/index.css"]
---

## Scope

The signed-in app: shell, Home, Jobs, a single job, Applications (board + one application), Learn, Profile (My profile, My CV, My website editors), Search settings (today's Preferences), Settings, plus sign-in and sign-up. Mode: Operate. The public website (`/p/<handle>`) and CV designs are the user's documents and are out of scope.

## Audience and task

Any job seeker in Malaysia, on a phone in the morning or a laptop when preparing an application. Task per visit: see what is new, act on what needs them, prepare and send one application, keep the board current, read what Learn picked. Brief constraint from the user: easy to use; several features feel too complicated today. Each screen leads with one action; advanced options hide until asked for.

## Chosen direction

Risograph zine (v3 round 2026-12-19, chosen by the user from three mocks; source of truth `.impeccable/mocks/v3/riso/home.html`, `learn.html` and their PNGs). Code-led. Memorable moment: the misregistered teal-and-pink date numeral and wordmark; a rubber stamp lands when an application is marked sent.

## Confirmed cuts

- Menu: five areas in a top bar (Home, Jobs, Applications, Learn with an unread count, Profile); theme toggle and avatar menu on the right; the task tray shows only while work runs; Search settings and Admin live in the avatar menu. Phones: a bottom tab bar of the five areas.
- Home, Jobs, Applications, Profile keep the 2026-12-16 cuts (one fact headline, one button; New / Saved / All; one list grouped by stage; preview-led My CV).

## Unresolved

- Page-level redesigns follow this shared layer, one page agent per area.

## Direction contract

THESIS: Tailr is a two-ink zine printed for you each morning: teal carries the structure, fluoro pink marks what needs you, and where they cross they overprint to deep navy. Refuses the category default of a grey sidebar, white cards with soft shadows and a greeting hero.

OWN-WORLD: Uncoated paper #F2F0EA with fine grain behind the text, riso black #211E1F text, teal #00838A rules and halftones (#006A70 for text and fills), fluoro pink #FF48B0 for attention, overprint navy #14285A, pale teal #D7E5E0 and pink #FADDE9 panels. Dark prints the same inks on black stock (#1A1918) and blends by lightening. Bricolage Grotesque at 75% width, 750-800, for display; Work Sans for body and UI. Sentence case. Teal top rules on sections, dotted dividers, filled and outlined label chips, rubber stamps used sparingly.

STORY: The visitor reads today's sheet top to bottom, sees in pink what needs them, trusts the match because the tape measures it, does the one next thing, and leaves with the run in order.

FIRST VIEWPORT: Home at 1440: a 72px top bar (misregistered Tailr wordmark, five nav items with the active one on a rough pink block, theme and avatar right) over a double teal rule. Then the date block (day, a 116px misregistered numeral, month) beside a 66px display headline with a pink highlighter bar under its key words, one lede, and a teal-tint ticket on the right. Below: Needs you now, My applications and Learn as three ruled columns. Phone: wordmark and tools on top, a five-tab bar fixed at the bottom with the pink active block.

FORM: Risograph zine, chosen from the v3 mocks (riso, broadsheet, transit); seed: none (unavailable).

Signature interaction and motion: marking sent lands a rubber stamp (scale 1.15 to 1, rotate, 180ms, ink settles); the halftone density of a stage grows as an application advances; theme change spreads from the toggle. Nothing else animates. Reduced motion: instant.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
