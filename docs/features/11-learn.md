# 11 · Learn

A personal daily edition about the AI world: what was released, what is worth learning, what
is hot, what is becoming standard and what is cutting edge, chosen for your profession, how
deep you go and your topics, and tied to the jobs you want. Design:
[`docs/superpowers/specs/2026-12-16-learn-page-design.md`](../superpowers/specs/2026-12-16-learn-page-design.md);
API: [`2026-12-16-learn-api-contract.md`](../superpowers/specs/2026-12-16-learn-api-contract.md).

## What people see (`/learn`)

- **Learn** is the fifth area of the menu, in teal.
- A fact headline ("8 things for you today.", the same title size as every area), who it was
  picked for ("Picked for a Staff Nurse who uses AI at work") and when the next edition comes.
- **Check for new posts** checks every source now (about a minute; `learn.refresh`, shown in
  **Working on it**) and adds what's new at the top, then says how many ("2 new posts, at the
  top."). It shares a lock with the hourly collect, at most 6 times an hour.
- **Today** and **Saved** tabs, and **Today's mix**: each label with its colour, icon and count;
  pressing one shows only those posts. **Change what you see** opens, on the page:
  - **How deep**: New to AI, Using AI at work or Building with AI.
  - **Topics**: chips.
  - **Language**: English or Bahasa Malaysia; this changes the content, not the page.
  - **Fields**: one or two profession groups, the job you want first.
  - The first values are guessed from your CV and Search settings, and say so.
- Each post sits under a 2px rule in its label's colour:
  - its label hangs from the rule (own colour and icon), **Big update** in ink for additions
    during the day, and **New** for posts added since Learn was last opened
  - the title, linking to the original; the first post of the day reads larger
  - source and date
  - a three-sentence summary with **Listen**: Tailr's server reads it aloud with ILMU's
    warm female voice, the one Mentora uses (`LEARN_TTS_VOICE`, default voice_1), at a calm
    pace (`LEARN_TTS_SPEED`, 0.8, about 155 words a minute) with a breath between
    sentences, cached so each one is made once. Code-like words are
    rewritten as words first ("anthropic-sdk-python v2.21.0" is read "anthropic sdk python
    version two point twenty-one point zero"); sent as they are, ILMU's Malaysian-trained
    voice reads them as Malay-sounding gibberish
  - a **why** line ("7 of the jobs you want ask for LLM APIs"): a skill counts only when
    the post is about it (its topics or title), and no two posts in an edition give the
    same skill or topic as their reason
  - the actions **5-min explainer**, **30-min lab**, **Save** and **Not for me**
- **5-min explainer** and **30-min lab** open on their own page, `/learn/{post}/explainer` or
  `/learn/{post}/lab`, with **Read the original** and a link to the other one beside it:
  - While Tailr writes one, it shows the three steps of the work and which one it's on; the
    work also shows in **Working on it**, and you can leave the page.
  - The explainer has: what it is, why it matters, an **Example** from your field (an
    illustration), and key points, and can be heard in the same voice.
  - The lab has: the goal, what you need (each tool marked Free, Free plan or Paid),
    numbered steps with copyable code, **Check your result**, and how to talk about it in an
    interview.
  - Both end with their sources, **Checked on** and **Report a mistake**.
- **Not for me** removes the post for good with one press (it is also taken out of Saved);
  similar posts rank lower.
- **Home** shows **New in Learn** (or **Today in Learn** once everything's been seen) with up
  to three posts, and the Learn tab carries a count of new posts.
- A person with neither a CV nor Search settings is pointed to Home's **Get started**.

## How editions are made

1. **Collect** (`learn.collect`, hourly at :07): plug-ins in `modules/learn/sources/`:
   - about 85 checked RSS/Atom feeds (AI labs, vendors, and publications for non-tech fields)
   - Hacker News
   - GitHub releases
   - Hugging Face trending
   - arXiv (shown only to people who build with AI)
   - Brave web search, off until `WEB_SEARCH_API_KEY` is set
   Posts older than 7 days are skipped.
2. **Process**: duplicates are merged, so the same story from several sites is one post with
   the official source first. Readable text is fetched (respecting robots.txt, never behind
   logins or paywalls). One AI pass gives:
   - the label
   - profession groups
   - depth
   - a big-update score
   - whether there is **something to learn or try**; posts without it never enter an edition
   This shared work has its own daily token cap (`LEARN_AI_DAILY_TOKENS`), apart from each
   person's allowance.
3. **Editions** (`learn.dispatch_due`, every 5 minutes): built at the person's morning, the same
   time as their daily job update, or 07:00 when that is off.
   - **Ranking** uses: the profile's match vector, the fields, depth, topics, freshness, the
     skills employers ask for in the jobs you want, and "Not for me" history.
   - Up to 10 posts above the quality bar; a post is never shown to the same person twice.
   - Summaries are written when a post first enters someone's edition, then shared per depth
     and language.
   - A first visit with no edition yet builds one in the background.
4. **Big updates** (`learn.big_updates`, hourly at :37): at most 2 a day per person, each with a
   bell notification (`learn.big_update`).
5. **Explainers and labs**: written on first request as background work (`learn.explainer`,
   `learn.lab`), from the post's text plus fetched official docs for labs, then shared per
   post, field, depth and language. A reported piece is hidden for that person and kept for
   review.
   - A lab follows the sources' own steps when they show them. Otherwise it is hands-on
     practice of the post's idea with everyday tools (Python, a text editor, a spreadsheet,
     the reader's AI assistant) that names nothing the sources don't show.
   - Checks, in the spirit of ADR 0003:
     - **Rules** (`checks.py`): numbers, versions and links must be in the sources, and no
       blanks may be left.
     - **AI judge**: checks each sentence, step and tool, and sorts each flag as being about
       the subject (a product, command, feature, number or event) or about the exercise
       (a file name or sample data the reader makes up). Only subject flags remove text.
   - A draft that ends up too thin is written once more with what the check found. If it
     still fails, the reader sees an honest "couldn't check it" with **Try again**.
6. **Clean-up** (`learn.clear_old`, daily): unsaved posts leave after `LEARN_RETENTION_DAYS`
   (14).

Nothing from anyone's CV is sent to a search service: queries come only from the fixed list of
profession groups (`modules/learn/professions.py`).

## Settings

See `.env.example`, which documents each setting:
- `LEARN_SOURCES_ENABLED`
- `LEARN_AI_DAILY_TOKENS`
- `LEARN_EDITION_SIZE`
- `LEARN_BIG_UPDATES_PER_DAY`
- `LEARN_RETENTION_DAYS`
- `GITHUB_TOKEN`
- `WEB_SEARCH_API_KEY`
- `LEARN_SEARCH_DAILY_CAP`
- `LEARN_DEEP_QUERIES_PER_GROUP`
- `LEARN_TTS_MODEL`, `LEARN_TTS_VOICE`, `LEARN_TTS_SPEED`
- `LEARN_REFRESH_MIN_MINUTES`, `LEARN_REFRESH_MAX`

To fill Learn right away locally: `make learn-now`. It collects, reads and builds today's
editions for everyone, using the real sources and AI.

## Tests

- Backend:
  - unit tests in `tests/unit/learn/`: ranking, deduplication, sources, checks, schedule
  - integration tests in `tests/integration/test_learn.py` and `test_learn_v2.py`: every
    route, editions, pieces, reports, audio, refresh, news and privacy between users
  - fixtures in `tests/fixtures/learn/`
- Frontend: `src/features/learn/__tests__/`. `src/features/learn/contract.ts` fails to compile
  if the generated API schema stops matching Learn's types.
- E2E: `e2e/tests/learn.spec.ts` covers the edition, Save, the Saved tab, the settings, the
  explainer page, Home's Learn panel and axe checks.

## Not yet

- An admin screen for reported pieces.
- YouTube, podcasts and email digests.
