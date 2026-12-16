# Profile Builder

**Status:** shipped in M1.

The profile is everything Tailr knows about a person's career. Every tailored resume,
cover letter and match score is built from it, so it has to be complete, accurate and easy
to keep up to date.

## What users see

### Import (`/profile/import`)

- **Drop a CV** on the drop area, or choose a file: PDF, Word (.docx), a photo/scan
  (PNG, JPG, WebP) or a .txt file, up to 10 MB. LinkedIn's "Save to PDF" works too.
- **Paste as text** when a file won't open.
- **No CV? Type it in instead** goes straight to the builder (see [Without a CV](#without-a-cv)).

### Reading and review (`/profile/import/:id`)

While the CV is read, the page shows the steps on hairlines, one live line in words
("Finding your job titles and employers", "Spotting achievements with numbers", ...), and the
time so far ("It usually
takes 20 to 40 seconds, a little longer for a scan") and four steps: Upload, Read the text,
Understand it, Ready. Progress is pushed over server-sent events (polling as a fallback),
and reading continues on the server if you leave: **Your CV is read** (or **We couldn't
read that CV**) arrives as a notification, and the read shows in **Working on it** (see
[background work](10-background-work.md)).

| Stage | What happens |
|---|---|
| Uploaded | File stored privately |
| Reading your CV | Text layer extracted (PDF/Word/text); scans and photos are read by the vision model |
| Understanding your experience | The AI turns the text into a structured profile |
| Ready to review | Counts (roles, achievements, skills, qualifications) and a live resume preview |

Nothing is saved until the user chooses **Save to my profile**. If a profile already exists
they choose **Add to my profile** (merge: adds what's new, never overwrites their edits) or
**Replace my profile**. Scanned files carry a note to check names and numbers.

### Without a CV

Anyone can start without a CV. **No CV? Type it in** (on Home and the import page) opens the
builder, whose opening line says so: a name, the job you do or want and a few skills are
enough to start. As soon as anything is saved, setup step 1 is done and, while setting up, a
**Step 2 of 3** band under the title points to **Set up your search**.

### Builder (`/profile`)

- Sections: About you, Summary, Experience, Projects, Education, Skills, Certifications,
  Languages. Lists can be reordered and items opened/closed.
- **Autosave**: changes save ~1 second after you stop typing. The indicator shows unsaved,
  saving, saved, or a problem with a one-click fix. Saves carry a version number, so an
  edit in another tab is never silently overwritten ("Changed in another tab. Load latest").
- **Profile strength** (0–100, the tape at the top left): ten checks with weights and
  plain-language hints; click one to jump to its section.
- **Achievement hints** on each bullet: *Fill in the [brackets]*, *Starts weakly*,
  *No number yet*, *Too short*, *Long: trim it*.
- **Improve this point** (the pen on any achievement): rewrites it with a strong verb and visible
  impact, **never inventing numbers**; where a number would help it puts a `[placeholder]`
  and asks for it. It runs in the background ("Writing a stronger version… You can keep
  editing."), so every other field stays editable; the answer appears under the line as
  **Tailr's suggestion**: **Use this**, **Try again** or **Keep mine**. Leave the page and
  come back within the hour and the answer for that same line is still there.
- **Write it for me** (Summary): a 40–80 word summary built only from profile facts, also in
  the background ("Writing…"); it appears as **Tailr wrote this from your profile** with
  **Use this** or **Keep mine**.
- Text Tailr wrote is shown as a pencilled note (a light chalk tint inside a dashed edge) with
  a label, never underlined,
  so it can't be mistaken for a link.
- **Live preview**: an A4 page in the same single-column, ATS-safe layout Tailr's PDFs use
  (beside the editor on wide screens; the Preview button elsewhere).

## How it works

```
upload ─▶ storage (private disk) ─▶ cv_imports row (queued) ─▶ worker: profile.process_import
   reading:        pdfium text layer │ python-docx │ utf-8 │ image → vision OCR (ilmu-vision-v1.3)
   understanding:  ilmu-v3.1, strict JSON schema → ProfileDraft → ids assigned → ProfileDocument
   ready:          draft stored on the import; live event "profile.import"
apply ─▶ replace or merge into profiles.document (version + 1), onboarding moves to "radar"
```

- The profile is one validated JSON document per user (`profiles.document`), see
  [ADR 0002](../adr/0002-profile-as-document.md). Every item has a stable id; bullets are the
  **facts** that tailoring will cite.
- Strength is deterministic (no AI): instant, stable and explainable (`strength.py`).
- AI calls go through `app/ai/client.py`: strict structured output with one repair retry,
  retries with backoff on 429/5xx, a concurrency gate, per-user daily token budget, and every
  call metered in `ai_runs`.

## API

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/v1/profile` | Document, version, strength (`exists: false` before the first save) |
| `PUT` | `/api/v1/profile` | Save `{document, version}`; 409 `version_conflict` if stale |
| `POST` | `/api/v1/profile/imports` | Upload a CV (multipart `file`) → 202 + import |
| `POST` | `/api/v1/profile/imports/text` | Paste CV text → 202 + import |
| `GET` | `/api/v1/profile/imports/{id}` | Status, error, draft and stats |
| `POST` | `/api/v1/profile/imports/{id}/apply` | `{mode: "replace" \| "merge"}` |
| `POST` | `/api/v1/profile/coach/bullet` | `{text, title?, company?}` → a [background task](10-background-work.md) whose result is the suggestion, reason and questions |
| `POST` | `/api/v1/profile/coach/summary` | → a background task whose result is a summary written from the profile |

Limits: 12 imports per hour, 60 coaching calls per hour, AI daily token budget per user.
Error codes: `unsupported_file`, `bad_file`, `file_too_large`, `version_conflict`,
`import_not_ready`, `profile_too_thin`, `rate_limited`, `ai_budget`, `ai_not_configured`.

## Privacy

CVs are stored on the server's private volume (never the web root), readable only through the
owner's account. The extractor ignores IC/NRIC numbers, date of birth, marital status and
religion. Generated documents never include them.

## Tests

- `tests/unit/profile/`: document validation, ids, merge rules, strength checks, bullet
  hints, strict schema conversion, text extraction from real PDF/PNG/DOCX/TXT fixtures.
- `tests/integration/test_profile.py`: save/versioning/conflicts, PDF import end to end (real
  PDF, fake AI), image import via vision, paste + merge, failure messages, bad uploads,
  privacy between users, coach, summary.
- Frontend: `features/profile/__tests__/types.test.ts` and `reading.test.ts` and `reading-status.test.tsx`
  (the reading steps and timing), `features/tasks/__tests__/useResumableTask.test.ts` (results kept across visits),
  `lib/__tests__/list.test.ts`.
