# 11 · Daily Read

Called Learn until 2026-12-20, and still `learn` in the code, the API (`/api/v1/learn`) and
the database; the page is at `/daily-read`, and old `/learn` links are sent there.

A personal daily edition about the AI world: what was released, what is worth learning, what
is hot, what is becoming standard and what is cutting edge, chosen for your profession, how
deep you go and your topics, and tied to the jobs you want. Design:
[`docs/superpowers/specs/2026-12-16-learn-page-design.md`](../superpowers/specs/2026-12-16-learn-page-design.md);
API: [`2026-12-16-learn-api-contract.md`](../superpowers/specs/2026-12-16-learn-api-contract.md).

## What people see (`/learn`)

- **Learn** is the fifth area of the menu, in teal.
- The edition's date printed large, the headline **Today's edition**, and a line saying who it
  was picked for, how many posts from how many sources, and how many are still unread
  ("Picked for a Staff Nurse who uses AI at work. 12 posts from 9 sources, and 9 you haven't
  read yet."). Beside it, a teal panel with **Check for new posts** and when the next edition
  comes.
- **Check for new posts** checks every source now (about a minute; `learn.refresh`, shown in
  **Working on it**) and adds what's new at the top, then says how many ("2 new posts, at the
  top."). It shares a lock with the hourly collect, at most 6 times an hour.
- **Today** and **Saved** tabs, and the label filters: **All** and each of the five labels with
  its icon and count (a label no post carries today can't be pressed); pressing one shows only
  those posts, and the line on the right says how many show and how many are read. **Change
  what you see** (in the panel and the side) opens, on the page:
  - **How deep**: New to AI, Using AI at work or Building with AI.
  - **Topics**: chips.
  - **Language**: English or Bahasa Malaysia; this changes the content, not the page.
  - **Fields**: one or two profession groups, the job you want first.
  - The first values are guessed from your CV and Search settings, and say so.
- Posts are printed in sections, each under a teal rule with its heading. First, on a pink
  panel and larger: **Big updates** (added during the day), or else **Top stories** (the first
  two of an unfiltered edition of more than four). Then **New releases** (GitHub, model hubs,
  or labelled Just released), **From company and lab blogs** (a vendor's own blog),
  **From blogs and publications** (when the server doesn't say whether it's official),
  **In the news** (web articles), **From the community** (publications, Hacker News) and
  **Research** (papers, or labelled Cutting edge). Empty sections don't show.
- Posts from earlier editions stay on the page, read marks and all, until they are deleted
  (a week): each joins its section after today's posts (it never leads), newest day first.
  They come a page of whole days at a time (at least 20 posts); **Show earlier posts** loads
  the next page (`GET /learn/earlier`).
- Each post sits on a dotted rule, with a margin on the left:
  - the source's name, the kind of source (Company blog, Publication, GitHub, Model hub,
    Research paper, Via Hacker News, Web article, or Article when unknown), the day
    ("Published today", "Found yesterday") and its label (own colour and icon)
  - **New** for posts added since Learn was last opened (not when every post is new)
  - once read: the title printed lighter with a teal check, the label gone quiet, and a
    **Read** stamp in the margin (it replaces **New**)
  - the title, linking to the original
  - a summary of three or four sentences, the gist of the post with its important facts
    (names, numbers, dates, prices, who can use it), in the post's own order. Its first
    sentence says what it is and who made it, so it makes sense heard without the title.
    **Listen** reads the summary alone, not the title: Tailr's server reads it with ILMU's
    warm female voice, the one Mentora uses (`LEARN_TTS_VOICE`, default voice_1), at a calm
    pace (`LEARN_TTS_SPEED`, 0.8, about 155 words a minute) with a breath between
    sentences, cached so each one is made once. Code-like words are
    rewritten as words first ("anthropic-sdk-python v2.21.0" is read "anthropic sdk python
    version two point twenty-one point zero"); sent as they are, ILMU's Malaysian-trained
    voice reads them as Malay-sounding gibberish
  - a **why** line ("7 of the jobs you want ask for LLM APIs"): a skill counts only when
    the post is about it (its topics or title), and no two posts in an edition give the
    same skill or topic as their reason
  - **Also covered by** the other sites that reported it, each name once
  - the actions **5-min explainer**, **Save** and **Not for me**
- Beside the list (below it on smaller screens): **Sources today** (each source with its
  kind and how many posts it gave, the first eight then **Show more sources**), **Picked
  from** (how deep, your fields and topics, **Learn settings**) and **Saved** (how many,
  and a way to the Saved tab).
- **A post is read** once its explainer opens, its original (the title, **Read the
  original**, or another site under "Also covered by") opens, or listening starts. The mark shows at
  once in Today, Saved and Home, per person (`learn_user_posts.read_at`, the first time).
- **5-min explainer** opens on its own page, `/learn/{post}/explainer`: the post's title,
  who it was written for ("A 5-min explainer for Nursing. How deep: Using AI at work."),
  **Listen** and **Read the original** up front, and the post itself (source, kind, label,
  day, why you) on a pink card beside it. Old lab links (`/learn/{post}/lab`) open the
  explainer.
  - While Tailr writes it, it shows the three steps of the work and which one it's on; the
    work also shows in **Working on it**, and you can leave the page. The post's summary
    shows below while you wait.
  - It explains that one post: **The gist** (what the post says, in its order, with its key
    details and numbers), **How it works**, an **Example** from your field (an illustration:
    the situation, then **Before** and **After** printed side by side), **Why it matters to you**, **Key points**,
    and **Words to know** for jargon (when there is any). It can be heard in the same voice,
    in that order.
  - It ends with its sources, **Checked on** and **Report a mistake**.
- **Not for me** removes the post for good with one press (it is also taken out of Saved);
  similar posts rank lower.
- **Home** shows **New in Learn** (or **Today in Learn** once everything's been seen) with up
  to three posts, each marked **Read** once read, and how much of today's edition is left
  ("9 of 12 unread in today's edition."); the Learn tab carries a count of new posts.
- A person with neither a CV nor Search settings is pointed to Home's **Get started**.

## How editions are made

1. **Collect** (`learn.collect`, hourly at :07): plug-ins in `modules/learn/sources/`, each
   checked by hand (dates in the files). Reading a post costs AI, so sources and searches only
   for professions nobody follows are left out (`followed_groups`, from the Daily Read settings
   of everyone with an active account); they start the hour after someone does. General AI news
   and sources for any job are always collected:
   - about 96 RSS/Atom feeds (`catalog.py`): AI labs and vendors (OpenAI, Google DeepMind,
     Microsoft Research, Engineering at Meta, Hugging Face...), the daily recaps (AI News by
     smol.ai, now on Latent Space, which also recaps r/LocalLLaMA; TLDR AI; Last Week in
     AI), leading practitioners (Simon Willison, Hamel Husain, Ahead of AI, Latent Space,
     One Useful Thing, Lil'Log, Eugene Yan, Karpathy), daily.dev's tips for coding with AI
     (its AI posts only), The Rundown AI, AI Explained on YouTube, Techmeme
     (each item becomes the story it links to), and publications for non-tech fields
   - pages without a feed, read for their newest dated articles (`pages.py`): Anthropic news,
     Anthropic Engineering, Microsoft AI, The Batch and The Summary AI (a beehiiv newsletter
     with no feed). A page is read up to
     `LEARN_FETCH_MAX_BYTES` (1.5 MB), like an article
   - Hacker News (Algolia): stories of the last 24 hours with 50+ points about AI, or 300+
     whatever the title says; the site is the source, the discussion another source. One
     page of 200 is asked for; a full page is logged (`learn_hn_page_full`), as stories may
     have been left out
   - GitHub releases
   - Hugging Face trending models, and Daily Papers with 10+ upvotes (as arXiv papers)
   - arXiv (papers are shown only to people who build with AI)
   - web search (SerpAPI, Google News), off until `SERPAPI_KEY` is set: core AI news (3
     queries hourly over the last 12 hours, 15 daily over two days) and 2 searches daily, over
     two days, per profession group someone follows. "Check for new posts" runs the 3 hourly queries
     again when the last collect is over 10 minutes old. At most about 173 searches a day (with
     every group followed), plus 3 per check; `LEARN_SEARCH_DAILY_CAP` (300) is the hard stop, spent in that order. The budget
     is in `websearch.py`. A run counts its searches against the cap up front and gives back
     what it didn't run; a daily search is done for the day only once it has run, so a run
     that fails before searching, or that the cap cuts short, leaves the rest for the next
     hour.
   Posts older than 7 days are skipped. Reddit (r/LocalLLaMA, r/MachineLearning,
   r/ArtificialInteligence) is left out: it refuses RSS and JSON without an OAuth app, from
   the server and from a home connection alike (checked 2026-12-20).
2. **Process**: duplicates are merged, so the same story from several sites is one post told
   by its best source, the others listed under it (see **One story, one post** below).
   Readable text is fetched (respecting robots.txt, never behind
   logins or paywalls). One AI pass gives:
   - the label
   - profession groups
   - depth
   - a big-update score
   - the **AI heart** (0-100): how central the post is to the AI world, on an anchored
     rubric in `prompts.ASSESS_SYSTEM` (90+: a frontier release; under 30: an SDK patch,
     vendor marketing or a generic "AI in <industry>" piece). Under `LEARN_HEART_FLOOR` (50)
     a post never enters an edition; a post only for non-tech fields needs
     `LEARN_HEART_FLOOR_PROFESSION` (35), and a GitHub patch release `LEARN_HEART_PATCH_MIN`
     (75)
   - whether there is **something to learn, try or understand**; posts without it never
     enter an edition
   This shared work has its own daily token cap (`LEARN_AI_DAILY_TOKENS`), apart from each
   person's allowance.
3. **Editions** (`learn.dispatch_due`, every 5 minutes): built at the person's morning, the same
   time as their daily job update, or 07:00 when that is off.
   - **Ranking** (`ranking.py`): the AI heart weighs most (.42), then how many other sites
     tell the story (.08) and freshness (.08); personal fit decides between posts of like
     weight: fields (.14), the profile's match vector (.08), topics (.06), the skills
     employers ask for in the jobs you want (.05), depth (.05) and the big-update score
     (.04), less "Not for me" history. A post with a heart of 70+ reaches everyone whose
     depth it suits. At most 3 posts from one source, and one label at most 40% of an
     edition unless nothing else is left.
   - The pool ranked for each person (the 400 most important ready posts of the week) is
     taken heart first; a post scored before the heart existed counts as average (40) there
     too, so it isn't always the first left out.
   - Up to `LEARN_EDITION_SIZE` (20) posts above the quality bar, counting what **Check for
     new posts** adds; a post is never shown to the same person twice.
   - Summaries are written when a post first enters someone's edition, then shared per depth
     and language.
   - A first visit with no edition yet builds one in the background.
4. **Big updates** (`learn.big_updates`, hourly at :37): at most 2 a day per person, each with a
   bell notification (`learn.big_update`).
5. **Explainers** (`pieces.py`): written on first request as background work
   (`learn.explainer`), then shared per post, field, depth and language. A reported one is
   hidden for that person and kept for review.
   - Written from the post's whole text (up to `LEARN_TEXT_MAX_CHARS`, 12,000 characters)
     plus up to two other sites' reports of the same story (4,000 characters each), read at
     writing time and cited as sources. Discussion threads (Hacker News) are never sources.
   - Three to four minutes when Listen reads it, never more than four (`explainer_fit.py`):
     420 to 480 words, at least 380 and never over 500. Listen reads about 134 words a
     minute, pauses included (a 983-word explainer took 7 min 18 s, a 522-word one 3 min 54 s). The page still calls it
     a 5-min explainer. The gist, then **In detail** (the post, 2 or 3 paragraphs), how it
     works, the example, why it matters, key points and words to know. Shorter after the check: written once more, told how many
     words to add; the longer draft is kept. Longer: general background goes first, then the
     post's later detail. A draft the check rejects gets up to three tries
     (`learn_explainer_unchecked` logs each failed one).
   - A short story (sources under 420 words) gets more reports (`more_reports.py`): one
     Google web search for the post's title (SerpAPI, counted against
     `LEARN_SEARCH_DAILY_CAP`, remembered a week per post), up to three pages read and cited,
     never the post itself, a discussion, a video, a social post or a page mostly not in a
     Latin script. Still short after that: a **Background** section ("General context, not
     from the post.") of the general ideas behind the story, checked like the rest except
     that widely known, general explanations pass.
   - Listen reads every part, so an explainer is about 3 to 4 minutes of audio.
   - Checks, in the spirit of ADR 0003:
     - **Rules** (`checks.py`): numbers, versions and links must be in the sources, and no
       blanks may be left. A term must be one the sources use.
     - **AI judge**: checks each sentence, key point and term, and sorts each flag as being
       about the subject (a product, feature, number or event) or about the illustration
       (the made-up person, their files or sample data in the example). Only subject flags
       remove text.
   - A draft that ends up missing a part (the gist, how it works, why it matters, any part
     of the example, or 3 key points) is written once more with what the check found. If it
     still fails, the reader sees an honest "couldn't check it" with **Try again**.
   - The 30-minute lab was removed (migration `c7d2f4a8e915` deleted stored labs, and the
     old-shape explainers, which are written again when next opened; `bf7f574ae1f9` drops
     the doc links posts kept for it, `learn_posts.links`).
   - An explainer deleted before or while it is written (by that migration, or its post
     leaving) is logged (`learn_piece_missing`, `learn_piece_gone`) and the work ends
     quietly. Queued work of a kind that no longer exists (`learn.lab`) fails with a plain
     reason.
   - **Deploy order** for these migrations: the backend, worker and scheduler ship with the
     frontend, together. An older worker still writes `learn_posts.links` and the lab, so
     stop it (and any `learn_reassess` run from the older code) before migrating.
6. **Clean-up** (`learn.clear_old`, daily): unsaved posts leave after `LEARN_RETENTION_DAYS`
   (7, counted from when the post was found).

### When an edition can't be built

A build takes seconds. One that goes wrong is tried 3 times in all (`MAX_BUILD_ATTEMPTS`),
counted in `learn_editions.build_attempts` before each try starts:

- **It fails with an error**: the edition is marked failed and a visit at least 2 minutes
  later tries again.
- **It takes the worker down**: nothing is left to mark it, so the queue hands the job to the
  next worker after 10 to 15 minutes, and the count still goes up. Without the limit this
  goes on for ever (32 times on 24 December 2026).
- **Its job is lost**: an edition that hasn't moved for 20 minutes (`BUILD_STUCK_AFTER`) is
  queued again on a visit.

Until the tries run out the page says the edition is being put together. After that the state
is `failed` (`GET /learn/today` and `/learn/news`), the page stops asking, says so, and offers
**Try again** (`POST /learn/today/retry`): one more try, at most 6 an hour. Look for
`learn_edition_failed` and `learn_edition_given_up` in the worker's log.

Ranking runs inside the worker, so it must stay quick: work that holds the worker up for
several seconds makes it lose the job queue and die. Terms are looked up with a plain text
search, not a pattern per term: past 512 patterns Python compiles each one again every time,
which made ranking 400 posts against 607 skills take 20 seconds.

Nothing from anyone's CV, settings or topics is sent to a search service: queries come only
from fixed lists in code (core AI news in `sources/websearch.py`, profession groups in
`modules/learn/professions.py`).

Posts assessed before the AI heart existed rank as average (40). To score recent ones after
deploying: `docker compose exec backend python -m app.scripts.learn_reassess --days 3` (one
AI call per post on the shared budget; safe to run again).
- A post that enters editions only now (one the older rule dropped) is embedded if it has
  no embedding and checked for a twin, as live processing does; a twin is listed under the
  post telling the same story.
- It stops before less than `--reserve` (default 0.5) of today's shared AI budget is left,
  so live processing keeps that share, and says how many posts are left. `--max N` takes at
  most the newest N in one run.
- `--repair` (no assessing) gives ready posts found in the last `--days` days an embedding
  when they have none, then folds each story told by several of them into its best telling
  (the keeper below). For posts an older reassess made ready without either, and for a pool
  filled under the older twin rule (near-identical text only). It checks every post again
  while a pass still folds something (up to 3 passes), as one fold can bring two stories'
  posts within reach. To fold the whole editions' pool:
  `docker compose exec backend python -m app.scripts.learn_reassess --repair --days 7`
  (no AI call for posts that have an embedding; safe to run again). Editions built before
  keep what they show.

Summaries are written once per post and kept. After the way they are written changes (the
prompt in `prompts.py`, or `SENTENCES` in `summaries.py`), write the stored ones again:
`docker compose exec backend python -m app.scripts.learn_summaries` (one AI call per stored
summary on the shared budget; a summary that can't be written again keeps its old text;
each post's audio is made again from the new text). Bump `READING` in `audio.py` whenever
what is read aloud changes.

### One story, one post

A story told by several sites is one post, everywhere: in the shared pool, in each edition,
in **Check for new posts** and in big updates. The post comes from its best source; the
others are listed under it as "also covered by" (`other_sources`, at most 6).

- **At collect** (`collect.py`): a link already stored, or a title with nearly the same
  words (`text.same_story`), is merged into the post found earlier; an official source
  takes over its link.
- **At processing** (`process.py`, after the embedding): the closest post found within 3
  days that tells the same story is its twin (`stories.same_story`); a twin folded already
  stands for the post it was folded into, so a report close to another report but not to
  the official post still joins the official post. Two posts tell one story when the
  cosine similarity of their embeddings is
  - at least **0.88** (`STRONG`), whatever their titles say; or
  - at least **0.75** (`NEAR`), they come from different sites, and both titles carry the
    same distinctive name: one with a version (GPT-6.3, Lyria 4, Glimmer 1.5; unicode
    hyphens count as hyphens), or a capitalised word that is neither a common word nor a
    name many stories carry (Astra, Helium, Skydive; not Gemini, OpenAI, Workspace, Copilot:
    `stories.PLATFORMS`).
- **The keeper**: official first, then the higher AI heart, then the one people have been
  shown, then the older (`stories.keeper_rank`). The other is listed under it and dropped as
  a "duplicate". A new post is checked before its assessment (saving that AI call), so it
  has no heart yet and folds into the story's post, unless it is official: then it is
  assessed first and, once ready, takes the story over, and the earlier post (with
  everything listed under it) folds into it. An official post that fails the bar is listed
  under the earlier post instead.
- **Editions** (`edition.one_per_story`): of candidates telling one story only the best is
  picked, and none is picked that tells a story the person was shown in the last 3 days (by
  the same rule, or because it lists a post they saw). So whoever saw the earlier telling
  keeps it in their edition and isn't shown the official one again.

Calibrated on the dev pool (December 2026: 800 ready posts, 203 pairs found within 3 days
of each other at 0.78 or more). All 22 pairs at 0.88+ told one story. Same story from two
sites ran 0.78-0.95 (OpenAI and SD Times on GPT-6.3 Astra 0.833, SD Times and AI Magazine
0.810, the AINews recap and SD Times 0.798, blog.google and CNBC on Gemini Helium 0.833,
Meta AI and dev.meta.ai on Muse Glimmer 1.5 0.892), while different stories came as close:
a weekly roundup and Gemini Helium 0.853, two AWS posts on Bedrock AgentCore 0.856, Zapier's
Google Workspace explainer and Workspace's Gemini Helium post 0.785. Of the 181 pairs from
0.78 to 0.88, the rule folds 81, all one story but three: a roundup naming a launch
("OpenAI Skydive, Mistral 5 and All the Other AI Releases") with two posts it names, and an
Antigravity explainer with an Antigravity admin update (0.816). Tellings that share no name
and sit under 0.88 stay two posts (Lyria 4 told as "Google gives music its own Nano Banana",
0.857). When a new platform name starts folding different stories, add it to
`stories.PLATFORMS`.

2026-12-20, lowered `NEAR` from 0.78 to 0.75 after a recap came back the day after its story
was read. On production (799 posts) second reports and recaps with a name in common ran
0.75-0.78: the AINews recap of Gemini Titanium and Google's post 0.7799, Skydive 0.7796,
INTELLECT-4 0.7671, Gemini Helium in Copilot 0.7574, Glimmer 1.5 on AI Gateway. Under 0.75 a
shared name stops meaning one story (two NYC schools stories 0.7499, two Colorado AI-law
stories 0.7471). Recaps can sit lower still (AINews on Claude Conjectures 0.673); those stay
two posts.

## Chat about a post

Design: [`2026-12-20-daily-read-chat-design.md`](../superpowers/specs/2026-12-20-daily-read-chat-design.md).

A post's "Ask" action (or "Your chat", once there is one) and the explainer page's "Ask about
this post" open `/daily-read/:postId/chat`. One chat per person and post; the first question
creates it and saves the post. The Chats tab lists chats newest first by last question.

- **Answers** are written in the worker (`learn.chat_answer`) by the model with two tools,
  `search_web` and `read_page` (`backend/app/modules/learn/chat/`). The post is source [1];
  each page read becomes the next number, and the answer cites them as [n]. Per question: up
  to 3 searches, 4 page reads and 8 model turns (the last has no tools). The last 6 finished
  exchanges are sent as history. The model is told the person's field, depth and language
  only, never their name or CV, and searches carry only the model's query.
- **Live:** each answer's steps and text go to a Redis stream (`learn:chat:live:{id}`, kept
  10 minutes); `GET /learn/chat-answers/{id}/live` sends them as server-sent events, replaying
  from the start or after `Last-Event-ID`. A finished answer is sent from the database. An
  answer still writing after 10 minutes counts as failed.
- **Limits:** `LEARN_CHAT_QUESTIONS_DAILY` (20) questions per person in a 24-hour window
  from the first; "Start over" doesn't give them back. Each question also counts against the
  person's AI allowance.
- **Search share:** chat has its own counter (`learn:chat:searches:{date}`) and searches only
  while it has run fewer than `LEARN_CHAT_SEARCH_DAILY_CAP` (100) today and today's searches,
  plus Daily Read's planned searches still to run today, plus `LEARN_CHAT_SEARCH_RESERVE`
  (30), stay within `LEARN_SEARCH_DAILY_CAP` (300). Results are cached a day per query.
  Past that, answers come from the post and pages already read, and say search is used up.
- **Retention:** `clear_old` keeps any post with a chat. "Not for me" hides the post from
  the feed but keeps its chat; only "Start over" deletes a chat's messages.
- **Starters:** 4 questions per post, depth and language (`learn.chat_starters`), shared;
  until written, a new chat shows four general ones.
- **AI purposes:** `learn.chat`, `learn.chat.follow_ups`, `learn.chat.starters`.

## Settings

See `.env.example`, which documents each setting:
- `LEARN_SOURCES_ENABLED`
- `LEARN_AI_DAILY_TOKENS`
- `LEARN_EDITION_SIZE`
- `LEARN_BIG_UPDATES_PER_DAY`
- `LEARN_RETENTION_DAYS`
- `LEARN_HEART_FLOOR`, `LEARN_HEART_FLOOR_PROFESSION`, `LEARN_HEART_PATCH_MIN`
- `GITHUB_TOKEN`
- `SERPAPI_KEY`
- `LEARN_SEARCH_DAILY_CAP`, `LEARN_SEARCH_QUERIES_PER_GROUP`
- `LEARN_TTS_MODEL`, `LEARN_TTS_VOICE`, `LEARN_TTS_SPEED`
- `LEARN_REFRESH_MIN_MINUTES`, `LEARN_REFRESH_MAX`
- `LEARN_CHAT_QUESTIONS_DAILY`, `LEARN_CHAT_SEARCH_DAILY_CAP`, `LEARN_CHAT_SEARCH_RESERVE`,
  `LEARN_CHAT_PAGE_CHARS`

To fill Learn right away locally: `make learn-now`. It collects, reads and builds today's
editions for everyone, using the real sources and AI.

## Tests

- Backend:
  - unit tests in `tests/unit/learn/`: ranking, deduplication (`test_stories.py`: the
    same-story rule and the keeper), sources (feeds, pages, Hacker News, Daily Papers, web
    search and its budget), the AI heart, checks, schedule
  - integration tests in `tests/integration/test_learn.py`, `test_learn_v2.py`,
    `test_learn_v3.py`, `test_learn_heart.py`, `test_learn_stories.py` and
    `test_learn_builds.py`: every route, editions, builds that go wrong, explainers, reports, audio, refresh, news, read marks, privacy between users,
    the heart's floors and ranking, the edition size and re-scoring, and one post per story
    (folding, an official post taking a story over, the repair, one story per edition)
  - fixtures in `tests/fixtures/learn/`
- Frontend: `src/features/learn/__tests__/`. `src/features/learn/contract.ts` fails to compile
  if the generated API schema stops matching Learn's types.
- Chat: `tests/unit/ai/`, `tests/unit/learn/test_chat_*.py`, `tests/integration/test_learn_chat_*.py`,
  `src/features/learn/chat/__tests__/` and `e2e/tests/learn-chat.spec.ts`.
- E2E: `e2e/tests/learn.spec.ts` covers the edition, Save, the Saved tab, the settings, the
  explainer page and its post's read mark, old lab links, Home's Learn panel and axe checks.

## Not yet

- An admin screen for reported pieces.
- YouTube, podcasts and email digests.
