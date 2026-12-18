---
name: Tailr
description: Every application is a folder you keep, tabbed by stage, stamped when sent, always in order.
colors:
  pressboard: "#22385c"
  pressboard-raised: "#2c4670"
  rail-ink: "#e8eef7"
  rail-ink-muted: "#b7c3d6"
  bond-canvas: "#f5f6f4"
  surface: "#fbfbfa"
  surface-2: "#ebede8"
  surface-3: "#dfe2dc"
  ink: "#1b2230"
  ink-2: "#3f4757"
  ink-3: "#596273"
  line: "#dcdfd8"
  line-strong: "#b9beb4"
  primary: "#22385c"
  primary-hover: "#2c4670"
  primary-ink: "#ffffff"
  tape: "#f2c230"
  tape-deep: "#d9a90f"
  tape-ink: "#1d1700"
  tape-soft: "#fbefc4"
  chalk: "#2f55a4"
  chalk-soft: "#e3e9f5"
  pin: "#c2322f"
  pin-soft: "#f9e4e2"
  hue-jobs: "#2f9e5b"
  hue-jobs-ink: "#0b2615"
  hue-jobs-text: "#1d7543"
  hue-apps: "#5b3fa8"
  hue-apps-ink: "#ffffff"
  hue-apps-text: "#5b3fa8"
  hue-profile: "#e8743b"
  hue-profile-ink: "#2a1206"
  hue-profile-text: "#a8461a"
  hue-learn: "#1d9aa8"
  hue-learn-ink: "#04262b"
  hue-learn-text: "#0d6d78"
  hue-home-text: "#7d5e00"
  hue-saved: "#8a94a6"
  hue-saved-ink: "#141a24"
  fit-strong: "#1d7543"
  fit-good: "#2f55a4"
  fit-stretch: "#8a5804"
  fit-low: "#596273"
typography:
  display:
    fontFamily: "Archivo Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 1.9rem + 3.2vw, 4.75rem)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 72"
  title:
    fontFamily: "Archivo Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2rem, 1.55rem + 1.6vw, 3rem)"
    fontWeight: 780
    lineHeight: 1
    letterSpacing: "-0.015em"
    fontVariation: "'wdth' 76"
  headline:
    fontFamily: "Archivo Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Archivo Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "'tnum'"
  label:
    fontFamily: "Archivo Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.3
  tab:
    fontFamily: "Archivo Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 750
    lineHeight: 1
    letterSpacing: "0.06em"
    fontVariation: "'wdth' 75"
  figure:
    fontFamily: "Archivo Variable, ui-sans-serif, system-ui, sans-serif"
    fontWeight: 800
    letterSpacing: "-0.01em"
    fontFeature: "'tnum'"
    fontVariation: "'wdth' 82"
rounded:
  doc: "2px"
  tab: "5px 5px 2px 2px"
  control: "8px"
  panel: "10px"
  sheet: "14px"
spacing:
  row-y: "14px"
  row-y-job: "16px"
  section-rule: "12px"
  page-x-phone: "20px"
  page-x-tablet: "32px"
  page-x-desktop: "40px"
  page-x-wide: "64px"
  grid-gutter: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-lg:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-ink}"
    rounded: "{rounded.control}"
    padding: "0 24px"
    height: "48px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "32px"
  button-secondary-hover:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-ink}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-ghost-hover:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
  button-tape:
    backgroundColor: "{colors.tape}"
    textColor: "{colors.tape-ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-tape-hover:
    backgroundColor: "{colors.tape-deep}"
  button-danger:
    backgroundColor: "{colors.pin}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  choice-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-2}"
    rounded: "5px"
    padding: "4px 12px"
    height: "36px"
  choice-chip-on:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-ink}"
  index-tab-applied:
    backgroundColor: "{colors.hue-apps}"
    textColor: "{colors.hue-apps-ink}"
    typography: "{typography.tab}"
    rounded: "{rounded.tab}"
    padding: "5px 8px 4px"
  date-stamp:
    backgroundColor: "transparent"
    textColor: "{colors.hue-apps-text}"
    rounded: "4px"
    padding: "3px 10px 2px"
  rail-item-active:
    backgroundColor: "{colors.tape}"
    textColor: "{colors.tape-ink}"
    rounded: "10px 0 0 10px"
    padding: "0 24px 0 16px"
    height: "48px"
  dialog:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "28px"
    width: "34rem"
---

# Design System: Tailr

## Overview

**Creative North Star: "The Application Folder"**

Tailr is a filing system you keep on your desk. A pressboard-blue rail holds the app's five areas as index tabs; the page is cool bond-white paper; every job and application is a row on a hairline, not a card. Colour is never decoration: each index-tab hue belongs to one area of the app and one stage of an application, so yellow always means Home and Preparing, green Jobs and Offer, violet Applications and Sent, orange Profile and Interview, teal Learn. Hierarchy comes from type scale and ruled lines, not from boxes or shadows.

The page is calm and plain so the few marks on it carry weight. A condensed Archivo headline states one fact ("4 new jobs today."); one primary button follows; lists sit on a 12-column grid underneath. The match is carried only by the length of the measuring tape (FitTape), the product's signature. Motion is capped at three moments: the date stamp landing when an application is marked sent, a stage tab changing colour when an application moves stage, and the hue band running across the page top on a change of area. Menus, popovers and dialogs fade in briefly as functional feedback, not as moments. Everything else appears at once.

The system is one identity in light and dark. Dark mode is a dimmed slate, not black: the page and surfaces step up in grey-blue, the rail stays a lighter pressboard, the hues lift to stay readable, and the primary action turns a light pressboard blue with dark navy text. Yellow stays the tape and Home in both modes. The CV print designs and public website designs are the user's documents and sit outside this system. Rejected: the grey sidebar, floating white cards with soft shadows, pills everywhere, greeting heroes, user-selectable colour palettes, glows, and sparkle icons on AI actions.

**Key Characteristics:**
- Pressboard rail (240px) of index tabs; the active area is a full-hue tab breaking into the page.
- An 8px band of the area's hue across the top of every page.
- Rows on hairlines; section headings sit on a 2px ink rule. No cards, no resting shadows.
- One typeface, Archivo variable: condensed width for display, tabs and figures; normal width for everything else.
- Tabular figures, right-aligned.
- One mark grammar: tab = stage, stamp = sent.
- One primary action per screen; advanced options fold under "More options" or a disclosure.

## Colors

A cool paper-and-pressboard neutral base with five full-strength index-tab hues, each owned by exactly one area and one stage.

### Primary
- **Pressboard Blue** (pressboard / primary): the rail's ground and, in light mode, the primary button. Its raised step (pressboard-raised) is the rail hover and the primary hover. Inside the rail, text and surface tokens are remapped so shared controls read on blue without their own styles. In dark mode primary becomes a light pressboard blue with deep navy text, so the main action keeps the rail's family; it is never yellow, which stays the tape's.

### Secondary
- **Tape Yellow** (tape): the measuring tape, the Home area and the Preparing stage, the "due today" square on a row, text selection, and the `tape` button for the one search action ("Find jobs now"). Tape Deep is its hover; Tape Ink is the only text that sits on it.
- **Chalk Blue** (chalk): focus rings, the input focus border, caret, and quiet text links ("Change search settings"). Never a fill for buttons.

### Tertiary (index-tab hues)
- **Ledger Green** (hue-jobs): Jobs area, Offer stage; the "New" mark and a saved bookmark use its text variant.
- **Stamp Violet** (hue-apps): Applications area, Applied/Sent stage, and the ink of the date stamp.
- **Folder Orange** (hue-profile): Profile area, Interview stage.
- **Manila Grey** (hue-saved): Saved stage and the Admin area.
- **Acetate Teal** (hue-learn): the Learn area only; it has no stage. Dark mode lifts it to #45c2d1 with #032428 ink, and #7fd6e2 as text. Learn's five post labels are not area hues. Each has its own **mark tone** (`--mark` for the ink, `--mark-soft` for the tint, set by `data-mark`): Just released cobalt, Hot right now raspberry, Becoming standard olive, Cutting edge plum, Worth learning deep teal. A post's 2px top rule is in its mark ink and its label hangs from that rule as a **hang tab** (tint fill, mark ink, square top, rounded bottom), always with the label's icon, so colour is never the only cue. Every pair is at least 5:1 in light and dark. A **Big update** is an ink hang tab with canvas text.
- Each hue has an `-ink` (text that sits on the swatch) and, where the swatch is too light to read as text on paper, a `-text` variant. Use the swatch only as a fill; use `-text` for coloured words.

### Neutral
- **Bond Canvas** (bond-canvas): the page.
- **Surface** (surface, surface-2, surface-3): inputs, dialogs and the phone tab bar; surface-2 is the row hover tone and ghost-button hover; surface-3 is the empty part of the tape and the disabled filled button.
- **Ink** (ink, ink-2, ink-3): headings and titles; secondary lines (company, location, lede); meta and counts. All three meet 4.5:1 on canvas and every surface.
- **Line** (line, line-strong): row hairlines; input borders and the stronger rule under hover.
- **Pin Red** (pin, pin-soft): errors and destructive actions only.
- **Fit scale** (fit-strong, fit-good, fit-stretch, fit-low): the wording next to a large tape ("Strong match"), never the tape itself.

### Named Rules
**The One Hue, One Meaning Rule.** An index-tab hue may only mean its area or its stage. Never use green, violet, orange or yellow for emphasis, decoration or status that is not that area or stage.

**The Semantic Token Rule.** Components use token names only, never hex. Every new colour pair is checked for 4.5:1 in both light and dark before it ships.

**The One Identity Rule.** There is one palette, in light and dark. No user-selectable themes or accent colours.

## Typography

**Display Font:** Archivo Variable, condensed (with ui-sans-serif, system-ui)
**Body Font:** Archivo Variable, normal width (same stack)
**Label/Mono Font:** none; tab labels and figures are Archivo at condensed widths.

**Character:** One family doing two jobs. Squeezed to 72% width at 800 it reads like a label-maker's headline; at normal width it is a plain, sturdy UI face. Figures are always tabular.

### Hierarchy
- **Display** (800, 72% width, clamp 2.75rem to 4.75rem, line-height 0.95): the 404 and error pages only. (The sign-in cover pushes the same voice to poster scale; see Folder Cover.)
- **Title** (780, 76% width, clamp 2rem to 3rem, line-height 1): every page title, including the five areas' fact headlines ("No new jobs today.", "12 things for you today.", "Applications") and the explainer and lab pages. All five areas open at the same size.
- **Headline** (700, 1.375rem, line-height 1.2): section headings on a 2px ink rule ("Needs you now", "Best matches"), dialog titles.
- **Body** (400, 0.9375rem, line-height 1.55): everything else. Row titles go to 600 at 1rem to 1.0625rem; secondary lines are 0.875rem to 0.9375rem in ink-2. Ledes are 1.1875rem.
- **Label** (600, 0.8125rem): field labels, fit wording, small button text.
- **Tab** (750, 75% width, 0.75rem, 0.06em tracking, uppercase): printed only on an index tab, the profile tabs, and the "New" mark on a job row.
- **Figure** (800, 82% width, tabular): percentages, counts next to headings, the large tape figure (2.75rem). Always right-aligned in lists.

### Named Rules
**The Condensed Is Reserved Rule.** Condensed width belongs to display, title, tab and figure roles only. Body copy, buttons and row titles stay at normal width.

**The Words Wrap Rule.** Text wraps and never truncates. Headings balance their lines, paragraphs avoid a lone last word, and long tokens break anywhere rather than overflow.

## Layout

Desktop (1024px and up) is a two-column frame: a sticky 240px rail (15rem) and the page. Pages centre in a column up to 80rem with side padding of 20px (phone), 32px (sm), 40px (lg) and 64px (xl). Every page opens with the 8px hue band (a neutral hairline-grey band on pages with no area, such as Settings).

Content sits on a 12-column grid at xl with 48px gutters. Home splits 7/5: Needs you now on the left, Best matches on the right behind a single vertical hairline with 48px padding. Job pages and My CV use a main column plus a sticky side column (16.5rem on My CV) holding the tape and one button. Below xl everything stacks to one column.

Phones (below 1024px): the rail becomes a sticky top bar (logo, task tray, bell, account) and a fixed bottom tab bar of the five areas. The active tab rises as a coloured index tab behind its icon; inactive ones keep a 4px hue peek under the icon. Pages reserve 96px at the foot for the bar. Everything works at 390px.

Rhythm: rows are 14px to 16px tall in padding, section heading rules sit 12px under the heading, sections are 48px apart. Rows are grids, not flex soups: title and secondary line, then the next step, then the action, collapsing to two lines on phones with the action on the right.

### Named Rules
**The One Next Thing Rule.** Each screen has one primary button. Secondary actions are text links or outlined buttons; advanced settings live under "More options" or a disclosure on a hairline.

## Elevation & Depth

Flat. Paper does not float. Depth comes from the rail's colour, the 2px ink rules under section headings, hairlines between rows, and a tone shift (surface-2 at 60%) under a hovered row. Only things that float over the page cast a shadow: menus, popovers, dialogs and side sheets. Nothing lifts on hover.

### Shadow Vocabulary
- **Sheet** (`box-shadow: 0 1px 2px rgb(27 34 48 / 0.08), 0 16px 40px -12px rgb(27 34 48 / 0.32)`; dark: a 1px light outline plus `0 20px 48px -16px rgb(6 10 18 / 0.6)`): dialogs, side sheets, menus and popovers, over a 45% ink overlay (60% in dark).

### Named Rules
**The Only Floating Things Cast Shadows Rule.** A shadow means "this is above the page". Rows, sections, panels and buttons never carry one. The sign-in sheet and the slips behind it count as floating: they are paper laid on the folder cover.

## Shapes

Paper is square, tabs and controls are softly cut, sheets barely round. Documents and the tape use 2px; controls (buttons, inputs, icon buttons) 8px; choice chips 5px and segmented options 6px; dialogs 14px. The index tab is the system's silhouette: rounded on top (5px) and nearly square at the base (2px), sitting on a ruled line like a tab cut from a folder. The rail's active item is rounded on its left only (10px) and runs off the rail's right edge into the page. The date stamp is a 2.5px violet outline at 4px radius, rotated −7°, with an ink-roughened edge.

## Components

### Buttons
Solid and plain: bold label, no shadow, a quick 0.97 give when pressed.
- **Shape:** gently cut corners (8px). Heights 32px (sm), 40px (md), 48px (lg).
- **Primary:** pressboard fill with white text (dark: light pressboard blue with deep navy text). One per screen; lg on page headers.
- **Secondary:** a 1.5px pressboard outline with pressboard text; fills on hover. The per-row "move to next stage" button. In dark it uses ink text on a line-strong outline.
- **Tape:** tape-yellow fill for the search action only, in both modes.
- **Ghost:** ink-2 text, surface-2 on hover. **Danger:** pin fill, destructive confirmations only.
- **Disabled:** filled buttons go quiet (surface-3 with ink-3), never a murky translucent fill.
- **Text action:** a quiet underlined link in primary (ink in dark) sits beside the primary button ("Search now").

### Chips
- **Style:** choice chips are 5px-cut, 1.5px line-strong outline on surface, ink-2 text at 600.
- **State:** selected fills with primary and shows a check; there are no decorative status pills anywhere else.

### Cards / Containers
There are no cards. A **Panel** is a titled part of a page: headline on a 2px ink rule with optional description and actions on the right, then content on hairlines. A **Disclosure** is a fold on a hairline with a chevron, for "Why this match", "More options" and other secondary content.

### Inputs / Fields
- **Style:** 44px tall, surface fill, 1.5px line-strong border, 8px radius; label above in the label role, hint below in ink-2.
- **Focus:** the border turns chalk with a 3px chalk halo at 22%.
- **Error / Disabled:** error turns the border pin and puts a pin message below; disabled goes surface-2 with ink-3 text.

### Navigation
- **Rail:** pressboard, 240px, logo plus task tray and bell at top, five area items as 48px index tabs (16px medium, bold when active). An inactive item shows a 6px sliver of its hue at the rail edge that widens to 10px on hover; the active item fills with its hue in full and its text takes the hue's ink. Search settings and the account menu sit at the foot.
- **Phone tab bar:** surface, fixed to the bottom, five equal tabs with icon and 0.75rem label (they fit at 360px); active tab gets the full-hue index tab behind its icon.

### Index Tab (signature)
When an application moves stage, its tab's fill and text ease to the new stage's colours (180ms, ease-tailor): the stage-tab moment.

A small coloured tab carrying a stage name in the tab role: Saved (grey), Preparing (yellow), Applied (violet), Interview (orange), Offer (green), Not successful (surface-3). On Applications each stage group is headed by its tab and a count on a 2px rule in the stage's hue. On Home's "Needs you now" each row leads with a tab in its stage's hue, worded as the next step ("Coming up", "Follow up", "Ready to send").

### Date Stamp (signature)
"SENT 8 DEC" pressed in violet onto a sent application's row: condensed 850 caps in a 2.5px outline, rotated −7°, 85% opacity (full opacity in dark), edge roughened by an SVG displacement filter. It lands only at the moment the application is marked sent (180ms, ease-tailor, from scale 1.15 at opacity 0 to rest); otherwise it is simply there.

### FitTape (signature)
The match gauge is a strip of measuring tape: a surface-3 track with faint ticks, tape-yellow measured part with dark ticks clipped at the score, and an ink pin. In lists it is the `row` size, full width in its own column so every job's tape compares at a glance, with the percentage printed right-aligned beside it as a figure. On a job page it is the large size with the figure (2.75rem) and fit wording above. It does not animate.

### Hue Band
An 8px band of the current area's hue across the top of the page. On a change of area it runs in from the left (scaleX 0 to 1, 420ms, ease-tailor). With reduced motion it is simply there.

### Dialog
A 34rem sheet, 14px radius, line-strong border, surface fill, sheet shadow; title in the headline role on a 2px ink rule with a close icon button. Side sheets come in from the right edge, full height, with a left hairline. The overlay and sheet fade in over 160ms and menus drop in from their trigger over 180ms: functional feedback that something opened, not one of the three moments.

### Tailr's Note (AI-written text)
Text Tailr wrote or changed reads as a pencilled note: an 8% chalk tint inside a 1px dashed chalk edge (chalk at 55%), 8px radius, 10px by 14px padding. No icon and no side bar; actions that ask Tailr to write use the pen icon.

### Folder Cover (auth surface)
Sign-in and sign-up are the folder's cover. The whole page is pressboard; poster and sheet sit in one centred 76rem column, the poster vertically centred against the sheet. A poster headline ("Jobs that fit you.") is set at clamp(2.75rem, 1rem + 4.4vw, 6rem) (about 80px at 1440, sized to balance the form, never to outweigh it), 800 weight, 70% width, line-height 0.86, with "fit" underlined by a short length of tape; a condensed 700 subline follows in rail-ink-2. Below it, on medium screens and up, three steps sit on faint rules, each headed by an index tab in an area hue (Find in Jobs green, Measure in Home yellow, Write in Applications violet) with a tabular step number. The form is a bond sheet (surface, 14px, sheet shadow, 27rem wide) whose folder tabs on its top edge (Sign in / Create account, 10px top corners) switch routes: the open tab is part of the paper, the closed one is pressboard-raised. On wide screens two slips are tucked behind the sheet, rotated a few degrees: one tabbed Preparing, one tabbed Applied with its date stamp. A desk-scale tape (68px tall) runs across the foot, measured to 92 with tabular numbers every 10 and a rail-ink pin; past the pin the tape goes quiet under pressboard. Slips and the big tape are decoration only and hidden on phones, where the poster shortens and the sheet follows it.

## Do's and Don'ts

### Do:
- **Do** put every list item on a hairline (1px line) and every section heading on a 2px ink rule.
- **Do** give each screen one primary button and fold advanced options under "More options" or a disclosure.
- **Do** carry a match only by the FitTape and a right-aligned tabular percentage.
- **Do** mark a stage with its index tab and a sent application with its date stamp.
- **Do** use the hue's `-text` variant for coloured words and the swatch only as a fill.
- **Do** limit motion to the three moments: the date stamp landing when marked sent, a stage tab changing colour, and the hue band on a change of area. Brief open fades on menus and dialogs are feedback, not moments. Reduced motion makes everything instant.
- **Do** use the pen icon (PenLine) for actions where Tailr writes or rewrites.

### Don't:
- **Don't** use cards, floating white boxes, glows, or shadows on anything that sits on the page.
- **Don't** use an area hue for anything except its area or stage.
- **Don't** add user-selectable palettes or accent colours; there is one identity in light and dark.
- **Don't** use sparkle icons for AI actions.
- **Don't** set body copy, buttons or row titles in the condensed width.
- **Don't** truncate text with ellipses; let it wrap.
- **Don't** animate entrances, lists, counters or the tape; content appears at once.
