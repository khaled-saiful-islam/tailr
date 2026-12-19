---
name: Tailr
description: A two-ink zine printed for you each morning; teal carries the structure, fluoro pink marks what needs you.
colors:
  paper: "#f2f0ea"
  ink: "#211e1f"
  ink-2: "#47423f"
  ink-3: "#69625e"
  teal: "#00838a"
  teal-deep: "#006a70"
  pink: "#ff48b0"
  pink-deep: "#b0125f"
  over: "#14285a"
  teal-tint: "#d7e5e0"
  pink-tint: "#fadde9"
  on-deep: "#f6f4ee"
  on-pink: "#211e1f"
  surface: "#f8f7f3"
  surface-2: "#e8e5dd"
  surface-3: "#dcd8cf"
  line: "#d6d1c8"
  line-strong: "#8c857d"
  tape-deep: "#ff70c2"
typography:
  display:
    fontFamily: "Bricolage Grotesque Variable, Arial Narrow, ui-sans-serif, sans-serif"
    fontSize: "clamp(2.75rem, 1.5rem + 3.6vw, 4.5rem)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.012em"
    fontVariation: "'wdth' 75"
  title:
    fontFamily: "Bricolage Grotesque Variable, Arial Narrow, ui-sans-serif, sans-serif"
    fontSize: "clamp(2.5rem, 4.6vw, 4.125rem)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.012em"
    fontVariation: "'wdth' 75"
  headline:
    fontFamily: "Bricolage Grotesque Variable, Arial Narrow, ui-sans-serif, sans-serif"
    fontSize: "clamp(1.6875rem, 1.4rem + 0.6vw, 1.875rem)"
    fontWeight: 750
    lineHeight: 1
    letterSpacing: "-0.005em"
    fontVariation: "'wdth' 75"
  body:
    fontFamily: "Work Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 420
    lineHeight: 1.55
    fontFeature: "'tnum'"
  label:
    fontFamily: "Work Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.3
  tab:
    fontFamily: "Work Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.2
  figure:
    fontFamily: "Bricolage Grotesque Variable, Arial Narrow, ui-sans-serif, sans-serif"
    fontWeight: 800
    letterSpacing: "0em"
    fontFeature: "'tnum'"
    fontVariation: "'wdth' 75"
rounded:
  doc: "2px"
  control: "3px"
  panel: "3px"
  sheet: "4px"
  stamp: "6px"
  pill: "999px"
spacing:
  page-max: "85rem"
  page-x-phone: "16px"
  page-x: "40px"
  bar-phone: "60px"
  bar: "72px"
  rule-gap: "16px"
  foot-reserve: "96px"
components:
  button-primary:
    backgroundColor: "{colors.teal-deep}"
    textColor: "{colors.on-deep}"
    rounded: "{rounded.control}"
    padding: "8px 18px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.over}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 18px"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.pink-tint}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.control}"
    padding: "8px 18px"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{colors.teal-tint}"
    textColor: "{colors.ink}"
  button-tape:
    backgroundColor: "{colors.pink}"
    textColor: "{colors.on-pink}"
    rounded: "{rounded.control}"
    padding: "8px 18px"
    height: "44px"
  button-tape-hover:
    backgroundColor: "{colors.tape-deep}"
  button-danger:
    backgroundColor: "{colors.pink-deep}"
    textColor: "{colors.on-deep}"
    rounded: "{rounded.control}"
    padding: "8px 18px"
    height: "44px"
  button-danger-hover:
    backgroundColor: "{colors.over}"
  button-link:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    padding: "0 2px"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  choice-chip:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "6px 14px"
    height: "40px"
  choice-chip-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  segmented-on:
    backgroundColor: "{colors.teal-deep}"
    textColor: "{colors.on-deep}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "40px"
  nav-item-active:
    backgroundColor: "{colors.pink}"
    textColor: "{colors.on-pink}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
    height: "44px"
  stage-label-applied:
    backgroundColor: "{colors.teal-deep}"
    textColor: "{colors.on-deep}"
    typography: "{typography.tab}"
    rounded: "{rounded.doc}"
    padding: "3px 9px 4px"
  date-stamp:
    backgroundColor: "transparent"
    textColor: "{colors.teal-deep}"
    rounded: "4px"
    padding: "4px 10px 3px"
  count-dot:
    backgroundColor: "{colors.teal-deep}"
    textColor: "{colors.on-deep}"
    rounded: "{rounded.pill}"
    height: "22px"
  dialog:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "28px"
    width: "34rem"
---

# Design System: Tailr

## Overview

**Creative North Star: "The Morning Print Run"**

Tailr is a two-ink risograph zine printed for the job seeker each morning. Crisp riso black type sits on uncoated off-white paper with a fine grain behind it. Teal ink carries the structure: section rules, the masthead's double rule, tape ticks, outlines. Fluoro pink marks what needs you: the page you are on, the measured part of the tape, a highlighter swipe under a headline's key words, counts that want attention. Where the two inks cross they overprint into deep navy, and that navy is also the hover on teal and the focus ring. Nothing else is coloured.

The page is a sheet, not an app chrome. A printed masthead (the misregistered Tailr wordmark, five areas, tools) sits over a double teal rule; under it each page states one fact in condensed Bricolage display type, offers one action, and lays its lists out on ruled lines. Print devices (grain, a speckled plate where ink didn't take, roughened stamp edges, the teal and pink plates slipping off register) make it feel printed, and every one of them stays off body text.

There is one identity in light and dark. Dark prints the same inks on black stock: the paper goes near-black, the inks lighten, and a second ink screens over the first instead of multiplying. The CV print designs and public website designs are the user's documents and sit outside this system. Rejected: the grey sidebar, white cards with soft shadows, a greeting hero, user-selectable palettes, and sparkle icons on AI actions.

**Key Characteristics:**
- Two inks plus their overprint on paper; black for words.
- A masthead over a double teal rule; sections open under a 3px speckled teal rule; rows divide on dotted rules or hairlines.
- Condensed Bricolage (75% width, 750 to 800) for display, headings and figures; Work Sans (420) for everything you read.
- Nearly square paper: 2px to 4px corners.
- The active place prints on a hand-cut pink block.
- One primary action per screen; advanced options fold under a disclosure.
- Motion is the stamp landing and the theme spreading from its toggle; reduced motion makes everything instant.

## Colors

Two inks, their overprint and two pale tints on warm uncoated paper, with riso black for text.

### Primary
- **Riso Teal** (teal): structure only. Section rules, the masthead's double rule, tape rules and ticks, the phone tab bar's top edge, the scrollbar thumb. At 3.99:1 on paper it never carries small text.
- **Deep Teal** (teal-deep): teal heavy enough for words and solid fills. The primary button's plate, the chosen segment, the Applied stage label, the date stamp, the unread count, quiet teal text actions and Tailr's notes.

### Secondary
The second ink is **fluoro pink** (riso orange was tried on 2026-12-19 and kept as the alternative). Its tokens keep the name `pink` (pink, pink-deep, pink-tint, on-pink), so "pink" below means the second ink, whichever it is. Both sets live in `frontend/src/styles/inks.css`; the rule at its end picks one (change `fluoro` to `orange` there, and the Settings proof colours in `AppearancePicker.tsx`, plus `public/favicon.svg`).

- **Fluoro Pink** (pink): attention. The active nav block, the measured part of the tape, the highlighter swipe, text selection, the caret, link underlines, the tape button, notification badges, the Interview stage, the "Why you" tag.
- **Deep Pink** (pink-deep, #b0125f): the second ink heavy enough to read as text. Errors, destructive actions, the stretch-fit wording.

### Tertiary
- **Overprint Navy** (over): teal printed over pink. Hover on any teal fill, the focus ring, the Offer stage, the good-fit wording. In dark it becomes a pale pink (#ffe1f1) so the ring and hover still read on black stock.
- **Teal Tint** and **Pink Tint** (teal-tint, pink-tint): pale ink panels with the grain showing through; teal-tint is the hover tone for icon buttons, menu items and inactive nav, pink-tint the hover for outlined buttons and chips.

### Neutral
- **Paper** (paper): the page, always under the grain.
- **Fresh Sheet** (surface, surface-2, surface-3): inputs, menus and dialogs; paper pressed a shade darker for quiet fills and row hover; the unprinted track and disabled fills.
- **Riso Black** (ink, ink-2, ink-3): headings and body; secondary lines; meta and counts. All three meet 4.5:1 on paper and every surface in both themes.
- **Rules** (line, line-strong): hairlines between rows; control edges at 3:1.
- **On-ink text** (on-deep, on-pink): the only text colours that sit on deep fills and on pink. Text on pink is black in both themes.

### Named Rules
**The Two Inks Rule.** Teal is structure, pink is attention, navy is where they cross. No third hue, no colour for decoration, and areas of the app do not own colours.

**The Teal Is Not Text Rule.** Bright teal draws rules, ticks and outlines. Words in teal use teal-deep.

**The Semantic Token Rule.** Components use token names only, never hex. Every text pair is checked for 4.5:1 in light and dark before it ships.

**The One Identity Rule.** One palette in light and dark. No user-selectable themes, palettes or accent colours.

## Typography

**Display Font:** Bricolage Grotesque Variable at 75% width (with Arial Narrow, ui-sans-serif)
**Body Font:** Work Sans Variable (with ui-sans-serif, system-ui)

**Character:** A squeezed, slightly quirky grotesque at heavy weight reads like a zine's headline type; Work Sans at 420 is a plain, warm reading face. Figures are tabular everywhere.

### Hierarchy
- **Display** (800, 75% width, clamp 2.75rem to 4.5rem, line-height 0.95): the 404 and error pages. The sign-in poster pushes the same voice to 6rem.
- **Title** (800, 75% width, clamp 2.5rem to 4.125rem, line-height 0.95): every page title, including the five areas' fact headlines. Key words may sit on the pink highlighter swipe.
- **Headline** (750, 75% width, clamp 1.6875rem to 1.875rem, line-height 1): section headings under a teal rule, dialog titles.
- **Body** (420, 1rem, line-height 1.55): everything you read. Row titles go to 600; secondary lines are 0.875rem to 0.9375rem in ink-2.
- **Label** (600, 0.8125rem): field labels, fit wording, menu headings.
- **Tab** (Work Sans 600, 0.8125rem, sentence case): the words on stage labels and chips.
- **Figure** (800, 75% width, tabular): counts beside headings, percentages, the large tape figure (2.75rem), the stamp's date.

### Named Rules
**The One Title Rule.** All five area pages open with the same title size (the title role). No page gets a bigger or smaller headline.

**The Words Wrap Rule.** Text wraps and never truncates; no ellipses. Headings balance their lines, paragraphs avoid a lone last word, long tokens break anywhere.

**The Sentence Case Rule.** Copy follows docs/ux-language.md: sentence case, plain words, no all-caps, and no middle dots as separators in new work.

**The Misregistration Is Display Rule.** The off-register teal and pink plates belong to the wordmark and display numerals only, never to headings people read in sentences or to body text.

## Layout

Pages sit in one centred column up to 85rem with 16px side padding on phones and 40px from 768px. The masthead is 60px tall on phones and 72px from 1024px, followed by the 7px double teal rule.

From 1024px the five areas sit in the masthead beside the wordmark, with the task tray, bell, theme toggle and account avatar on the right. Below 1024px the masthead keeps the wordmark and tools, and a tab bar of the five areas is fixed to the foot: paper with grain, a 3px teal top edge, icon over a label; the current tab sits on the pink block. Pages reserve 96px at the foot for it. Everything works at 360px.

A section opens under a 3px speckled teal rule with 16px above its heading. Rows divide on dotted rules (ink-3 dots every 5px) or hairlines. The sign-in page sets a poster beside a 27rem sheet from 1024px; on phones the poster shortens and the sheet follows it.

### Named Rules
**The One Next Thing Rule.** Each screen has one primary button. Other actions are outlined buttons or links; advanced settings fold under "More options" or a disclosure.

## Elevation & Depth

Flat, like printed paper. Depth comes from ink: rules, tints and the grain. Rows, sections and buttons never cast a shadow, and nothing lifts on hover; a hovered row presses a shade darker (surface-2 at 70%). Only things that float over the page cast the sheet shadow: menus, popovers, dialogs, side sheets and the sign-in sheet, each with a 1.5px ink edge. The overlay is ink at 45% (near-black at 62% in dark).

### Shadow Vocabulary
- **Sheet** (`box-shadow: 0 1px 2px rgb(33 30 31 / 0.1), 0 18px 40px -16px rgb(33 30 31 / 0.38)`; dark: a 1px light outline plus `0 20px 48px -16px rgb(0 0 0 / 0.65)`): floating sheets only.

### Named Rules
**The Only Floating Things Cast Shadows Rule.** A shadow means "this is above the page". Nothing that sits on the page carries one.

**The Grain Behind Rule.** The grain and mottle are the body's background, printed behind everything. Grain, speckle, roughened edges and misregistration are decoration and never sit on top of body text.

## Shapes

Printed paper is nearly square. Blocks, chips, stage labels and panels use 2px; buttons, inputs and segmented options 3px; floating sheets 4px. The date stamp is a 2.25px outline at 4px, the rubber stamp a double-ruled box at 6px, both rotated a few degrees with an ink-roughened edge. Round shapes are reserved for things that are round in print: the unread count, notification badges, the sticker, 44px icon buttons, the account avatar and choice chips. The pink block behind the active item is hand-cut: inset unevenly, turned about −1.2deg, edge roughened.

## Components

### Buttons
Printed plates: the label stays crisp while the fill underneath carries a speckled edge.
- **Shape:** 3px corners. Heights 36px (sm), 44px (md), 48px (lg); label Work Sans 600.
- **Primary:** a teal-deep plate with on-deep text; hover overprints it navy. One per screen.
- **Secondary:** a 1.75px riso-black outline with ink text; hover fills pink-tint.
- **Tape:** a pink plate with black text, for the one search action; hover deepens.
- **Ghost:** ink-2 text, teal-tint on hover. **Danger:** a pink-deep plate, overprinting navy on hover; destructive confirmations only.
- **Link:** ink text with a 2px pink underline that turns teal on hover.
- **Pressed / Disabled:** a quick 0.97 give when pressed. Disabled filled buttons go quiet (surface-3 plate, ink-3 text), never murky.

### Chips
- **Choice chips:** round, 1.5px ink-3 outline, ink text at 600; picked chips print solid black with paper text and a check, so state never rests on colour alone.
- **Segmented:** 3px boxes with a 1.75px black outline; the pick prints solid teal-deep.
- **Label chip:** a filled or outlined 2px chip (2px inset edge) whose inks come from the context; Learn's five labels each print as one of: pink fill (Just released), teal-deep fill (Cutting edge), teal-deep outline (Worth learning), pink edge with black text (Hot right now), black outline (Becoming standard). Each label always carries its icon.

### Stage labels (signature)
An application's stage is a small 2px chip printed with the stage's ink: Saved outlined in ink-3, Preparing teal-deep on teal-tint, Applied solid teal-deep, Interview solid pink, Offer solid overprint navy, Not successful outlined grey. Changing stage eases fill, text and edge over 180ms. Each stage also defines a halftone density (light teal screen at Saved, growing denser through Applied, switching to the pink plate at Interview, pink with a navy overprint screen at Offer) for stage swatches: the denser the print, the further along.

### Date stamp (signature)
"Sent 8 Dec" pressed in teal-deep onto a sent application: condensed 800 display figures in a 2.25px outline, rotated −7deg, edge roughened. It lands only at the moment an application is marked sent: from scale 1.15 and transparent to rest over 180ms. Otherwise it is simply there. The rubber stamp (a double-ruled box, small line over a bold line, teal or on a pink pad) is its larger cousin, used sparingly.

### FitTape (signature)
The match gauge is a strip between two teal rules, filled in fluoro pink up to the score with a speckled edge; teal ticks (long every 10, short every 5) print over the pink and overprint to navy. In lists it is the full-width row size with the percentage printed beside it as a figure; on a job page the large size carries the figure (2.75rem) and fit wording above. It does not animate.

### Cards / Containers
There are no cards. A section is a heading under a teal rule, then rows on dotted rules or hairlines. **Panels** are pale ink tints (teal-tint or pink-tint, 2px) with the grain showing through, for a side note or ticket. **Tailr's note** (text Tailr wrote or changed) is a 2px slip of teal-tint at 75% inside a 1.25px dashed teal-deep edge; actions that ask Tailr to write use the pen icon.

### Inputs / Fields
- **Style:** 44px tall, fresh-sheet fill, 1.5px line-strong edge (ink-3 on hover), 3px corners; label above in the label role, hint below in ink-2.
- **Focus:** the edge turns overprint navy and thickens with a 1.5px navy ring.
- **Error / Disabled:** error prints the edge and message in pink-deep; disabled goes surface-2 with ink-3 text.
- **Slider:** a track between two teal rules filling pink, with a 2px black-edged paper thumb.

### Navigation
- **Masthead:** misregistered wordmark (38px from 1024px, 32px below), five areas in Work Sans 600 at 1rem, ink-2 with a teal-tint block on hover; the current area on the hand-cut pink block. Learn shows its unread count as a teal-deep count dot. Tools are 44px round icon buttons with teal-tint hover; the avatar is a teal-tint circle.
- **Phone tab bar:** five equal tabs, icon over a 0.6875rem to 0.75rem label; the current tab on a tighter, more turned pink block.
- **Menus:** fresh sheets with a 1.5px ink edge and the sheet shadow; the header under a teal rule, groups on dotted rules, items highlight in teal-tint. They drop in from their trigger over 180ms.

### Dialog
A 34rem fresh sheet, 4px corners, 1.5px ink edge, sheet shadow, 28px padding; the title in the headline role under a teal rule with a round close button. Overlay and sheet fade in over 160ms; side sheets slide in from the right.

### Wordmark
"Tailr" in condensed Bricolage 800, printed in teal with a pink copy slipped 0.05em across and 0.035em down; where they overlap it prints navy (screen-blended in dark). The compact mark is the same treatment on a single T.

### Theme change
Switching theme spreads the new stock from the toggle as a growing circle over 520ms; without view transitions, colours ease across over 320ms. Reduced motion switches instantly.

## Do's and Don'ts

### Do:
- **Do** use teal for structure, pink for what needs the user, and navy only where they cross, on teal hover and for focus.
- **Do** set words in teal-deep or pink-deep, never in bright teal or pink.
- **Do** open sections under the 3px teal rule and divide rows with dotted rules or hairlines.
- **Do** give all five area pages the same title size, one primary button, and fold advanced options under a disclosure.
- **Do** carry a match only by the FitTape and a tabular percentage, and mark a sent application with its date stamp.
- **Do** use semantic tokens only and check every text pair for 4.5:1 in light and dark.
- **Do** keep motion to the stamp landing, stage labels easing on change, the theme spreading from its toggle, and brief open fades on menus and dialogs. Reduced motion makes everything instant.
- **Do** use the pen icon (PenLine) for actions where Tailr writes or rewrites.

### Don't:
- **Don't** put grain, speckle, roughened edges or misregistration on body text.
- **Don't** give areas of the app their own colours or add a third hue.
- **Don't** use cards, floating white boxes, glows, or shadows on anything that sits on the page.
- **Don't** add user-selectable palettes or accent colours.
- **Don't** use sparkle icons for AI actions.
- **Don't** truncate text with ellipses; let it wrap.
- **Don't** write in all caps, tracked capitals, or with middle dots as separators.
- **Don't** apply this system to CV print designs or public website designs; they are the user's documents.
