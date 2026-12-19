# Portfolio

**Status:** shipped in M7 (foundation in M6).

> **Users see:** *My website* (`/profile/website`); visitors see it at `/p/<address>`.

A personal website at `/p/<address>`, made from the profile. It is a portfolio, not a CV:
photo, about me, what I do, achievements, projects with their own case-study pages, a
career timeline, kind words from others, and a contact form. One page or several.

## What visitors see

| Part | Where it comes from |
|---|---|
| **Hero** | Your line ("I build AI that bank staff actually use."), name, title, city, availability, and actions: see my work, download CV (when the CV is shared), email me |
| **About** | Up to three short paragraphs in your voice, "Currently", quick facts (based in, experience, languages, studied) and interests |
| **What I do** | Three or four areas, each with one sentence and the tools you use there |
| **Achievements** | Highlights "by the numbers", your awards and your certifications |
| **Work** | Every project with its cover; each opens its own page |
| **Case study** (`/p/<address>/work/<project>`) | Overview, role, timeline, team, link, cover, the problem, how I did it, what happened, tools, lessons, a gallery, and the next project |
| **Experience** | Roles and education as a timeline, then skills by group |
| **Kind words** | Up to three real recommendations you paste in. Tailr never writes these |
| **Contact** | A form (job, freelance, or just saying hi), your email button, WhatsApp if you add a number, and your links |

**One page or several.** One page puts every section on home and the navigation scrolls.
Several pages gives Home (hero, achievements, three projects, a short about), About, Work
and Contact. Every address works both ways: `/p/<address>/about` scrolls to About on a
one-page site. Projects always get their own page.

## Six designs

All six are built phone-first with container queries, so the editor's desktop and phone
previews are exact. Each has light and dark modes and respects reduced motion.

| Design | For | Character |
|---|---|---|
| **Blueprint** | Engineers | A spec sheet: grid paper, path labels (`/work`), monospace details, a sidebar on wide screens |
| **Poster** | Graduates and generalists | Bright shapes, a bento "at a glance", stickers and bold colour |
| **Stamp** | Developers, makers, creators | Neo-brutalist print: thick ink borders, hard shadows that buttons press into, giant two-tone headlines, tilted skill stickers on a red panel, graph-paper and dot-grid sections (Bricolage Grotesque and Space Grotesk) |
| **Bento** | Product, engineering, generalists | Who you are at a glance, in tiles: role, stack, projects and numbers. Warm stone with a deep green accent |
| **Terminal** | Developers, engineers, DevOps | A code editor for developers, with a plain view for everyone else. Editor dark with a green prompt |
| **Parallax** | Designers, creatives, storytellers | A cinematic one-page scroll with your story in layers. Near-black with an off-white serif name |

Big headings never split a word. A heading marked `data-fit` keeps its designed size
unless its longest word ("recommendations" on a phone) is wider than the line, then
shrinks just enough (`src/public/portfolio/fit.ts`).

## The editor (Profile › My website)

The header says where the site stands (**Not published**, **Online, link only** or
**Online, public**), with **Open my website** once it's online. Four tabs, the less-used
parts of each folded under **More options**:

- **Publish**: who can see it, the address, **Copy link**, **Open page**, **QR code**, and
  **Visits**.
- **Content**: **About you** (photo, availability, city, contact email), **Your story**
  (your line, about, "Currently", outside work), **Key numbers**, and **Projects** (covers,
  the lead project, case studies with a gallery); under **More options**, **What you do**,
  **Awards** and **What people say**.
- **Design**: the template and **Colours** (match the visitor's device, light or dark);
  under **More options**, **Pages and contact** (one page or several, contact form,
  WhatsApp) and **Sections** (which show).
- **Messages**: the inbox, with an unread count on the tab.

Changes save as you type and show in the live preview at once, before saving; on phones the
editor and preview switch with **Edit / Preview**.

## AI drafting, under the truth rules

**Draft with AI** (on **Your story** and **What you do**) and **Draft case studies with
AI** write your line and about, your areas, or every case study, from the profile;
**Suggest from my profile** (Key numbers) picks up to four results with numbers.
Both run in the background: the button says **Drafting…** or **Finding numbers…**, a note
shows the current step ("About 20 seconds. You can keep working; your draft will show up
here."), and the rest of the editor stays usable. You see each draft before it replaces
anything: **Use this** or **Dismiss** for a draft (**Not now** for one case study), and
**Use these** (or **Use these instead**) or **Dismiss** for key numbers, which never
overwrite yours on arrival. What the AI couldn't write is listed under "Tailr needs more
from you", with **Got it**.

- Drafts survive leaving the page: a draft that finished in the last hour and wasn't used
  or dismissed shows again, in the panel it belongs to. Which drafts were used or dismissed
  is remembered in this browser.
- A finished website draft also sends a notification (**Your website draft is ready**).

- Only profile facts: numbers must appear in the facts they came from; a case study uses
  only its own project's summary and facts; tools come only from your skills.
- A second pass (the judge) reads each statement next to its source and drops anything
  the source doesn't say: an invented decision, reason, tool or result. If the judge is
  unavailable, case studies keep only the overview, outcome and tools.
- Anything Tailr couldn't write is listed under "Tailr needs more from you", in names you
  recognise ("the key decisions behind Policy assistant"), and only for the parts you
  asked for.

## Contact form

The owner's email address is never in the page. A message is stored, emailed to the owner
with Reply-To set to the visitor, and shown in the Inbox and as a notification.

- Bots: a hidden field, and a signed time stamp (sent faster than 3 seconds or older than
  a day) get a normal-looking success and nothing else.
- Limits: 3 messages per sender per 10 minutes, 10 a day, 50 a day per page. Senders are
  identified by a salted hash of their address, never stored raw.
- Link-heavy or repeated messages are flagged in the Inbox.

## Also in place (from M6)

- **Publishing**: Off / Anyone with the link / Public, a custom address shared with the
  CV, copy link, open, QR code.
- **Pictures**: checked by their bytes, stripped of all metadata (GPS included), resized
  and re-encoded as WebP.
- **Link previews**: title, Open Graph and Twitter tags, canonical URL, robots and
  schema.org `ProfilePage` JSON-LD written into the page by the backend, for every
  sub-page too; a 1200x630 preview image per template.
- **Visits**: once per visitor per day with a salted hash (no cookies), never bots or the
  owner, with sources (LinkedIn, WhatsApp, QR, other).
- **Privacy**: no phone unless you add WhatsApp, city-level location only, web links
  only, unfinished lines ("by [X%]") never shown, strict Content Security Policy.

## API

| Method | Path | What it does |
|---|---|---|
| GET / PUT | `/api/v1/public-profile` | Settings, portfolio words and visits; save (`version`) |
| GET | `/api/v1/public-profile/slug-check?slug=` | Is an address free |
| GET | `/api/v1/public-profile/preview` | The page as visitors would see it |
| POST | `/api/v1/public-profile/highlights/suggest` | Truth-checked highlights (202, a [background task](10-background-work.md)) |
| POST | `/api/v1/public-profile/draft` | Draft story, expertise or case studies (`parts`); 202, a background task that notifies when done |
| GET | `/api/v1/public-profile/messages` | The inbox |
| POST | `/api/v1/public-profile/messages/{id}/read` | Mark a message read |
| DELETE | `/api/v1/public-profile/messages/{id}` | Delete a message |
| GET | `/api/v1/public-profile/qr.svg?page=portfolio\|cv` | QR code |
| POST / DELETE | `/api/v1/images`, `/api/v1/images/{id}` | Upload (avatar, project) or delete a picture |
| GET | `/api/v1/images/{id}.webp` | A picture (public by unguessable id, cached a year) |
| GET | `/api/v1/public/profiles/{slug}`, `/og.jpg` | For visitors: the page data, the preview image |
| POST | `/api/v1/public/profiles/{slug}/contact` | Reveal the email button's address |
| POST | `/api/v1/public/profiles/{slug}/messages` | The contact form |
| GET | `/p/{slug}`, `/p/{slug}/{about,work,contact,work/<project>}` | The portfolio pages |

## Code

- Backend: `app/modules/public_profile/` (`assemble.py` builds the page, `drafting.py`
  the AI drafts and judge, `contact.py` the form, `shell.py` the shell and head tags),
  `app/modules/media/`, `app/modules/notifications/`.
- Frontend: `src/public/portfolio/` (site, router, contact form, fitting),
  `src/public/templates/<design>/` (each design's parts), `src/features/public-page/`
  (the editor; `useSuggestions.ts`, `suggestionResults.ts` and `remembered.ts` follow the
  background drafts).

## Serving the pages

`/p/<address>` (and `/cv/<address>`) are rendered by the backend: it fetches the built
public shell (`public.html`), writes the link-preview tags and the page data into it, and
caches the shell for a minute (`public_profile/shell.py`).

- Production and `make up`: the shell comes from the frontend container
  (`WEB_SHELL_URL`, default `http://frontend/public.html`).
- `make dev`: pages opened through the Vite dev server (:8403) use its hot-reloading shell.
  Vite's proxy adds the header `X-Tailr-Dev-Shell: 1`, and the backend uses
  `DEV_SHELL_URL` (set only in `docker-compose.dev.yml`) for those requests alone. Pages
  opened on :8400 keep the built shell, so both work side by side. Without `DEV_SHELL_URL`
  (production) the header does nothing.
