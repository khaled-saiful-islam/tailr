# CV Studio

**Status:** shipped in M6.

> **Users see:** *My CV* (`/profile/cv`).

A CV made from the profile, in one of six print-quality designs. Edit it by hand or
with AI (every line checked against the profile), download it as a PDF, or share a
link. **My profile**, **My CV** and **My website** sit together under **Profile** as tabs.

## What users see (`/profile/cv`)

One screen, led by the CV itself. Download is the main action; the words, AI edits, layout
and sharing open in dialogs.

- **Download PDF** at the top, always; it waits while edits are saving. Beside it, **Share a
  link** (**Shared by link** once it's on).
- **Design**: a row of the six designs above the CV, shown as thumbnails of the user's own
  CV (it scrolls sideways on phones). The chosen one carries a tab with a check; under the
  row, its one-line note and "Your words stay the same when you switch."

  | Design | Character | Best for |
  |---|---|---|
  | Meridian | Two columns, tinted side panel on every page, serif headings | Most roles |
  | Ledger | Swiss grid, one column, mono labels | Online application systems (ATS) |
  | Recital | Concert programme: Didone name, italic section titles, dotted leaders to the dates | Senior and client-facing roles |
  | Broadsheet | Newspaper masthead, drop cap, two columns | Business, communications |
  | Awesome | The Awesome-CV classic: centred name, accent-led section rules, organisation first, a footer with the month it was made | Engineering and technical roles |
  | Pragmatic | Plain modern sans: contact chips, the stack first, each role on one line, figures in bold | Software and product roles (ATS-friendly) |

- The CV, large: a live preview of the exact document the PDF prints, with faint lines
  where pages end and a page count. Updates swap in without flashing.
- Beside it (above it on narrower screens): **Colour** (six swatches), then **Improve with
  AI**, **Edit words** and **More options**.
- **More options**: **Photo** (optional; initials otherwise), **Page** (spacing comfortable
  or compact, paper A4 or US Letter, **Headings in** English or Bahasa Malaysia),
  **Contact** (**Show my email**, **Show my phone number on my downloads**) and
  **Sections** (which appear).
- **Edit words**: the same editor as Your application (headline, summary, every line with
  the profile facts it came from, skills), for this CV only. The user is the author: their
  edits aren't re-checked.
- **Improve with AI** (pen icon; runs in the background and shows in **Working on it**; a
  notification says when it's done):
  - **Polish every line** (impact first, sharper headline, new summary)
  - **Fit on one page**
  - **New headline and summary**
  - **Translate to Bahasa Malaysia** / **Translate to English**
  - **Or say what you want** ("Emphasise leadership and mentoring. Aim at product manager
    roles.") and **Apply**
  - **Last change**: what changed, lines checked, lines put back, skills left out, and
    **Undo this change**.
- When the profile changes after the CV was written: "Your profile changed since this CV
  was written." with **Start again from my profile** (keeps the design, replaces the words).
- **Share a link**: **Who can see your CV** (Off / Anyone with the link / Public), the
  address (shared with the portfolio), **Copy link**, **Open**, **QR code**.

## The share page (`/cv/<address>`)

The CV itself, scaled to fit any screen, under a bar with **Download PDF** and **Share**
(phone share sheet, or copy link / WhatsApp / LinkedIn). Link previews show the CV's
first page beside the person's name (rendered by the renderer, 1200x630 JPEG, about
70 KB). A shared CV never shows the phone number. "Anyone with the link" is marked
`noindex`. The page is the built public shell with the CV's link-preview tags filled in
(see [architecture](../architecture.md#public-pages)).

## How it works

- `cvs` table: design (`template`, `accent`, `options`), words (`content`, the same
  shape as a tailored resume, every line citing fact ids), `previous_content` for undo,
  `profile_version` (to spot an out-of-date CV), status for background edits,
  visibility, cached preview image.
- Designs are Jinja templates (`app/modules/cv/templates/`) with fonts inlined
  (`app/assets/fonts`, all SIL OFL). The same HTML is the preview, the share page's
  document and the PDF (printed by the renderer with the chosen paper size).
- Meridian's side panel reaches the paper's edge on every page: page margins are drawn
  by table header and footer spacers, which repeat on each printed page.
- Recital's leaders are a 3pt dotted border scaled by half, because Chromium prints only
  dotted borders of 3pt or more as round dots (tiled gradients turn into blurry images in
  the PDF). They draw no text: parsers read only the words.
- Bullet markers are inline boxes with a negative margin, never positioned: a positioned
  element is painted after the page's other text, so its words would come last in the
  PDF's text order. A test prints every design and reads the order back.
- Awesome's footer (month made, name, page number) is a fixed element printed after the
  page's text, in a strip the body keeps free on every page; only the page number is a
  page margin box. Pragmatic bolds figures (38%, RM 1.2 million, 40,000, 3x) in results,
  escaping everything else; small counts and years stay plain.
- Fonts are static instances (one file per weight) wherever the design allows, so the PDF
  embeds real fonts that parsers read with their spaces: Awesome (Source Sans 3),
  Pragmatic (Inter), Ledger (Archivo, Martian Mono) and the sans in Meridian and
  Broadsheet (Schibsted Grotesk). Newsreader and Bodoni Moda stay variable: they change
  their letterforms with the type size (optical size), which a static file can't.
- Every design keeps an entry's heading with its first line, its last two lines
  together, and a section title with what follows it.
- Retired designs were moved by migrations: Atelier to Transit and Monogram to Recital,
  then Transit to Pragmatic. The API refuses their names.
- AI edits (`app/modules/cv/ai.py`) use the same truth lock as Your application: fact-cited lines,
  numbers must match their facts, the AI judge, skills from the profile only, every
  role kept, restored lines translated faithfully. The headline and summary may only
  use numbers that appear in the profile.

## API

| Method | Path | What it does |
|---|---|---|
| GET / PUT | `/api/v1/cv` | Your CV (made on first visit); save design, words, visibility (`version`) |
| POST | `/api/v1/cv/ai` | Start an AI edit: `polish`, `one_page`, `summary`, `translate`, `custom` (202) |
| POST | `/api/v1/cv/undo?version=`, `/reset?version=` | Undo the last change; start again from the profile |
| GET | `/api/v1/cv/document.html?template=&accent=` | The document (preview; overrides don't save) |
| GET | `/api/v1/cv/cv.pdf` | Your PDF |
| GET | `/api/v1/public/cv/{slug}/document.html`, `/cv.pdf`, `/og.jpg` | The shared CV |
| GET | `/cv/{slug}` | The share page |

Limits: 30 AI edits a day; 30 PDF downloads an hour (per person, or per visitor IP).

## Code

- Backend: `app/modules/cv/` (`ai`, `content`, `render`, `og`, `service`, `router`,
  `worker`, `tasks`, `templates/`), `app/assets/fonts.py`.
- Frontend: `src/features/cv/` (`CvStudio`, `components/`), `src/public/CvViewer.tsx`.
- Tests: `tests/unit/cv/`, `tests/integration/test_cv.py`.
