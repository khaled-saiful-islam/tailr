# Daily Read chat: ask about a post

Design, 2026-12-20. Status: draft for approval.

## Intent and why

A Daily Read post gives a summary and a 5-minute explainer, but people want more: they want to
ask about a post, in their own words, and get practical help. The owner's words: "user can
chat about that article with the model. Model will answer user's question from the link or
websearch. User will ask to do some other things as well", meaning practical things: "If we
are talking about one model then user may ask about that model related questions etc."

It is a guided chat: Tailr suggests what to ask, so a beginner who doesn't know what to ask
still gets value. Chats are kept: people see their history and can carry on any chat later.

## Decisions made with the owner

1. A chat is about one post, on its own page.
2. Answers come from the post, and from a web search when the post doesn't say.
3. Practical questions are in scope: how to use the thing in the post, what it costs, how it
   compares, how to try it this week.
4. Guided: starter questions on a new chat, follow-up questions after each answer.
5. **One chat per post.** Opening a post's chat again continues it.
6. A history of chats; any chat can be resumed.
7. **Starting a chat saves the post.**
8. Web search through SerpAPI, as Daily Read already uses ("for now it is okay").
9. **Approach B: the model with tools** (see Approaches).
10. **Layout B: one column**, the post as a strip on top (see The chat page).

## Goals

- Ask anything about a post and get a short, sourced answer in seconds, with each step shown
  as it happens and the answer appearing word by word.
- Never stuck for what to ask: 4 starter questions per post, 2 or 3 follow-ups per answer.
- Leave and come back: every chat is saved, listed, and continues where it stopped.
- Cost stays inside fixed limits: per person, and for the shared web search cap.

## Non-goals

- A general assistant. Questions far from the post get a short answer and a nudge back.
- Chatting across several posts, or about the user's CV or job search.
- Running anything for the user (code, sign-ups, purchases). Tailr explains; the user acts.
- Sharing or exporting chats, voice input, reading answers aloud (later, maybe).
- Rewriting what the explainer or summary already does.

## Anti-goals (a failure even if it works)

- **Made-up answers.** Every claim comes from the post or a page actually read, with a link.
  When neither says, the answer says so.
- **Leaking the person.** Nothing from the CV, profile, name or email goes into a web search
  or to a page. Searches carry words from the question only.
- **Starving Daily Read.** Chat must never use up the searches the hourly and daily news
  checks need.
- **A template chat UI.** No speech bubbles, no avatars, no sparkle icons. It is Tailr's
  printed zine (DESIGN.md).

## Constraints

- **AI service:** ILMU, OpenAI-compatible `/chat/completions`. Verified this session: it
  supports tool calls (asked about a price, it chose to call a search tool) and streaming
  (first chunk in about 0.07s). `app/ai/client.py` has neither yet: it needs a streaming,
  tool-calling method, metered in `ai_runs` like every other call, plus support in
  `app/ai/fake.py` for tests.
- **AI allowance:** chat calls run with the person's `user_id`, so they count against their
  daily allowance through the existing `reserve`/`release` in `app/ai/client.py`. They must
  not use the shared `learn.` budget in `modules/learn/budget.py` (that is for `user_id=None`).
- **Web search cap:** `learn_search_daily_cap` is 300 a day, shared. Daily Read already plans
  173 a day (3 hourly searches x 24, 15 daily core searches, 2 per profession group x 43),
  plus one per short post's explainer (`more_reports.py`). About 125 are left.
- **Reading pages:** reuse `modules/learn/reader.py` (`WebReader.read`): it already checks
  robots.txt and paywalls, uses the SSRF-safe `fetch_public`, and bounds the text.
- **SerpAPI key:** read from settings only; never logged, never sent to the browser, never
  committed.
- **Privacy:** as Daily Read: the chat may know the person's profession group, depth and
  language (as the explainer does), never their CV.
- **Language:** answers in the person's Daily Read language (English or Malay).
- **Design system:** DESIGN.md and docs/ux-language.md: sentence case, words wrap (no
  ellipses), no middle dots, one primary button per screen, rows on dotted rules, no cards.
- **Accessibility:** WCAG 2.2 AA. The streaming answer is announced politely, not word by
  word; steps are announced as they finish; everything works by keyboard.
- **Tests:** TDD, 80% coverage, the repo's test setup (pytest in docker, vitest).

## Approaches

| | A. Fixed steps | **B. Model with tools (picked)** |
|---|---|---|
| How | The model answers from the post; if that isn't enough it names one search, the app runs it, reads 2 or 3 pages, then the model answers | The model gets "search the web" and "read a page" tools and decides when to use them, a few steps per question |
| Good | Predictable cost, at most one search; simpler to build and test | Can chain steps (search, read the docs, search again), which the owner's practical questions need |
| Weak | One try: can't follow a lead from one page to the next | Cost varies per question, so it needs hard limits |

Dropped: searching on every question (slower, and would use the search cap up in a few dozen
chats). The owner picked B because their examples are mostly questions a post itself won't
answer.

## The design

### Where a chat starts

- **Post rows** (Today, Saved): a new action, "Ask" with the message-circle icon, after
  "5-min explainer" in `PostActions.tsx`. A post that already has a chat shows "Your chat"
  instead.
- **Explainer page:** an "Ask about this post" button near the top; an outlined button, since
  that page keeps one primary action.
- Opening a chat for the first time saves the post (as the Save action does) and creates the
  chat. Just opening the page doesn't count as asking; the chat is created by the first
  question (my call: no empty chats in the history).

### The chat page (layout B)

Route: `/daily-read/:postId/chat`. Note: the existing `daily-read/:postId/:kind` route would
catch it; the chat route goes first.

From top to bottom, in one column up to 44rem:

1. "Daily Read" back link.
2. **The post strip:** a pink-tint panel with the source and day, the post's title, and two
   links: "Post" (the original, new tab) and "Explainer".
3. **A new chat:** the heading "Ask anything about this post", one line ("I'll answer from
   the post first, and search the web when it doesn't say."), then 4 starter questions as
   choice chips. Tapping one asks it.
4. **The conversation**, each exchange divided by a dotted rule:
   - "You asked" (label) and the question in the condensed headline face.
   - While answering: the steps, each with a check once done ("Read the post: it doesn't
     say", "Searched the web for "...", "Reading 2 pages") and a spinner on the current one.
   - The answer in plain reading text, appearing word by word, with small numbered marks
     (1, 2) after the sentences they support.
   - "Sources": the numbered links, each the site's name, opening in a new tab.
   - Once the answer is done, the steps fold to one line ("Answered from the post", "Used the
     post and 2 web pages"), which opens to show them again.
   - "Ask next": 2 or 3 follow-up chips, on the latest answer only.
5. **The box to type in**, under a 3px teal rule, kept at the bottom of the screen: a text
   field ("Ask about this post, or ask for something practical") and the primary "Ask" button
   (an arrow-only 44px button on phones). Under it: "Answers come from the post and the web,
   with links. 18 questions left today." and "Start over".

While an answer is being written, the box and chips are disabled (one question at a time per
chat). On phones the page is the same column, with the box above the tab bar.

The mockup (`.superpowers/brainstorm/64211-1797755590/content/chat-page.html`, not committed)
shows layout B, the post row action, the phone views and the Chats tab, with the Mistral post
as content.

### How an answer is made

**What the model is given:** the post's title, source, date and text (`learn_posts.text`);
the person's profession group, depth and language; the chat so far (my call: the last 6
exchanges, older ones dropped); today's date. A system prompt sets the rules below.

**Tools:**
- `search_web(query)`: one SerpAPI Google search (`websearch.search_web`); returns the top 5
  results as title, link and snippet. The prompt tells the model to search with words about
  the topic only, never the person.
- `read_page(url)`: the page's readable text through `WebReader.read`, bounded (my call:
  12,000 characters), only `http(s)` links. A page that can't be read returns "couldn't read
  this page", and the model moves on.

**Limits per question:** at most 3 searches and 4 page reads (my call), and at most 8 model
turns; then the model must answer with what it has. A tool call over a limit returns
"limit reached, answer now".

**Rules for the answer:**
- Answer from the post when it says; search only when it doesn't, or for practical facts
  (prices, versions, how to install) the post can't have.
- Every claim from a source carries its number; only pages actually read or the post can be
  sources. Search snippets alone are not sources.
- Short by default (about 80 to 200 words); steps as a numbered list; code in code blocks
  when the person asks for it.
- Says plainly when it can't find out ("The post doesn't say, and I couldn't find it.").
- Questions far from the post get one line and a nudge back to it.
- Ends with 2 or 3 follow-up questions, each under 70 characters, that the post or the web
  could answer.

**Starters:** 4 per post, written once per post, depth and language, and shared by everyone
with the same three (like summaries). Written when someone first opens the chat page; until
they're ready, the page shows 4 fixed starters ("What's actually new here?", "Explain this
simply", "What could I do with this at work?", "What should I learn first?").

### Streaming, leaving and coming back

Requirement: **an answer finishes and is saved even if the person leaves the page**, and
reopening the chat mid-answer shows it carrying on (or done).

My call for how: the answer runs in the worker (taskiq), not in the web request. It sends its
steps and text to a Redis stream per answer; the page follows it over server-sent events
(`GET .../live`, using `sse_starlette` as `api/system.py` does), replaying from the start when
it reconnects. The finished answer, its sources, steps and follow-ups are saved to the
database; the Redis stream expires a few minutes later. If the worker dies mid-answer, the
answer is marked failed after a timeout and shows "This answer didn't finish. Ask again."

### Your chats (history)

A third tab on Daily Read, "Chats", beside Today and Saved, with its count (`LearnTabs.tsx`).
Newest first by last question. Each row: the post's title; "The Observer. 2 questions, last
today at 16:30"; "You asked" and the last question in full; "Continue" with an arrow. The whole
row opens the chat. Empty state: one line saying chats appear here, and how to start one.

**A chat keeps its post (my call).** Daily Read deletes an unsaved post 7 days after it was
found (`repository.clear_old`); that cleanup skips any post that has a chat, so the chat and
its post strip always work. The chat points to `learn_posts` (no copy of the post).

- Removing the post from Saved doesn't touch its chat.
- "Not for me" on a post with a chat stays final for the feed (gone from Today, unsaved), but
  the chat stays under Chats and can still be opened and continued: it's the person's own
  conversation, and only "Start over" deletes it.
- The post is saved once, when the chat is created; later questions don't save it again.

### Start over

"Start over" (under the box) asks for confirmation in a dialog, then deletes the chat's
questions and answers and shows the starters again. Freed questions don't go back into the
daily count.

### Limits and cost

- **Per person:** 20 questions a day (setting `learn_chat_questions_daily`, my call), counted
  over the last 24 hours like the AI allowance. Each question also counts its tokens against
  the person's AI allowance. When either runs out, the box says so and when it resets.
- **Web searches (my call): Daily Read always comes first.** Chat may run a search only when
  both hold:
  1. chat has run fewer than 100 searches today (setting `learn_chat_search_daily_cap`);
  2. today's searches so far, plus Daily Read's planned searches still to run today, plus 30
     held back for short posts' explainers and "Check for new posts" (setting
     `learn_chat_search_reserve`), stay under the 300 cap.

  Each chat search counts on the same Redis counter for the day as every other search
  (`learn:search:calls:{date}`), so the 300 total never passes, plus a chat counter for rule 1.
  Both reset with that counter (midnight UTC, 8am in Malaysia). When chat can't search,
  `search_web` returns "web search is used up for now", the model answers from the post and
  pages it can read, and the answer says so.
- **Repeat searches are free:** results are kept for a day per query (Redis), so the same
  search from two people costs one.
- **Question length:** up to 1,000 characters.

### Data

- `learn_chats`: id, user_id, post_id, created_at, updated_at; one per person and post
  (unique). Deleted with the user.
- `learn_chat_messages`: id, chat_id, role (question or answer), text, sources (number, name,
  url), steps, follow_ups, status (writing, done, failed), created_at.
- Starters: stored per post, depth and language (a table, or a column on an existing shared
  table; builder's call).

### API (sketch; names are the builder's call)

- `GET /learn/chats`: the person's chats, for the Chats tab.
- `GET /learn/posts/{post_id}/chat`: the chat (or none), its messages, the starters, and the
  questions left today.
- `POST /learn/posts/{post_id}/chat/questions` `{text}`: creates the chat if needed, saves the
  post, starts the answer; 202 with the answer's id. 429 when a limit is reached; 409 while
  another answer in this chat is still being written.
- `GET /learn/chat-answers/{id}/live`: server-sent events: step, text, sources, follow-ups,
  done, failed.
- `DELETE /learn/chats/{id}/messages`: start over.

## Left to the builder

- The exact prompt wording, the event names, the table and column names, and where starters
  are stored.
- How the answer's text, numbers and follow-ups come back from the model (one call or a short
  second call), as long as the person sees text appear as it's written.
- How the steps' words read, within docs/ux-language.md.
- Markdown subset for answers (paragraphs, numbered lists, code blocks, links), rendered
  safely (no raw HTML).

## Testing

- Unit: the tool loop with the fake AI (answers from the post with no tools; one search then
  read then answer; hits each limit; a page that can't be read); the search share (counts
  inside the cap, refuses when spent, cached repeats are free); privacy (a search sends only
  the model's query; nothing from the profile reaches a tool).
- Integration: the API (first question creates the chat and saves the post; one per post;
  409 while writing; 429 at the limit; start over; history order), and the live stream
  replaying after a reconnect.
- Frontend: the page states (new, writing, done, failed, limit reached), the Chats tab, the
  post row action.
- End to end: start from a post row, tap a starter, see an answer with sources, leave, find
  it under Chats, continue.
- UI checked at 1440, 1024, 768 and 390, light and dark, with real posts.
