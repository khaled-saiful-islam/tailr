# Applications and this week (tracker and momentum)

**Status:** shipped in M8.

> **Users see:** *Applications* (`/applications`), with the stages Saved, Preparing, Applied, Interview, Offer, Not successful; *Needs you now* and *This week* on Home; *What employers ask for* on Jobs.

The tracker is where every job you're pursuing lives, from saved to signed. Momentum is what
brings you back: a weekly goal, a streak of days you checked your jobs, an honest funnel, and
a pulse of what your market asks for and pays.

## Tracker (`/applications`)

### How jobs get there

| You do this | The job lands in |
|---|---|
| Save a job on Home, Jobs or a job's page, or add one by link | **Saved** |
| Prepare an application | **Preparing** (moved forward if it was saved) |
| Press **I've applied** on Your application, or **Mark as sent** in Applications | **Applied** |
| Press **Add it** on a job page ("Not in your applications yet") | **Saved** |

Un-saving or hiding a job takes it off Applications only if nothing has happened to it yet
(still saved, no kit, no notes, no next step). Jobs saved or tailored before the tracker
existed were added by a one-off migration.

### The page, top to bottom

1. **Applications**, one line on the week ("1 of 5 sent this week, 7 in progress.") and
   **Add a job by link**.
2. **All applications** with its count: one list, grouped by stage in path order.
   - **Saved, Preparing, Applied, Interview, Offer**, each a divider with its index tab,
     its count and a few words on what it holds ("Sent. Waiting to hear back"). An empty
     stage says what it's for.
   - **Not successful** is folded at the bottom (**Show** / **Hide**).
   - Each row: the job, company and place, the **one next thing** (`nextAction`):
     "Prepare your application", "Ready: check it and send it", "Follow up today",
     "Technical interview, Tue 6 Oct, 10:00", "Sent 2 days ago. Waiting to hear back"
     (a small yellow mark when it's due today); and one button for the step forward:
     **Start preparing**, **Mark as sent**, **Got an interview**, **Got an offer**. The
     **…** menu has **It didn't work out** (or **Reopen it**) and **Remove** (asks first).
     The whole row opens the application.
   - A sent application carries a violet date stamp ("SENT 9 DEC"). When you mark one
     sent, its stamp lands (presses down and settles); otherwise nothing moves.
   - On wide screens, a row's handle drags it to another stage or within one; while
     dragging, **Not successful** says "Drop here to close it". With a keyboard: Space
     (or Enter) picks a row up, Up and Down move it within a stage, Left and Right to
     another stage, Space again drops it, Escape cancels. Screen readers hear where it is
     at each step. The lifted row is drawn in a portal, so nothing on the page can shift
     it.
3. Under the list, one sentence on how far you've got ("Of the 8 jobs you've saved, you
   applied to 5. 2 led to interviews, and 1 to an offer."). It counts the furthest stage
   each application reached, so moving one back never hides progress.

### Needs you now (on Home)

What to do today, most urgent first (`next.ts`, `needsYou`), up to four rows:

- A next step in the next three days: "Technical interview with Selat Pay" (**Coming up**).
- A follow-up that's due: "Follow up with Gajah Logistics" (**Follow up**).
- An interview whose date has passed: "How did it go with Nusantara Telco?" (**How did it
  go?**).
- An application ready to send: "Send your application to Teratai Bank" (**Ready to
  send**).
- An interview with no date yet (**Add the date**).

Each row carries its tab in the stage's colour and one action (**Prepare**, **See the
note**, **Update**, **Check and send**, **Add date**), and opens the application. More
than four: "And N more in Applications." When nothing is due: "Nothing needs you right
now.", pointing at saved jobs still waiting for an application.

### One application (`/applications/<id>`)

A page of its own (it used to be a side sheet). Old links (`/applications?open=<id>`)
redirect here.

- **Header**: back to **Applications**, and the stage tab with **Change** (a menu of every
  stage, **Not successful** included). Then the job, company and place, its match (the %
  and its band), **Job ad** and **Job details**. Once it's sent, the violet date stamp sits
  beside the title; it lands when you mark it sent on this page.
- **What to do now**, one card that changes with the stage:

  | Stage | The card |
  |---|---|
  | Saved | **Next: prepare your application** (language and **Prepare my application**), "Already sent it? **Mark as applied**", **Not interested any more** (takes it off Applications; the job stays on Jobs) |
  | Preparing | While it's written: **Tailr is writing your application** and **Watch it being written**. When ready: **Your application is ready to send**, three steps, **Open my application**, **Open the job ad**, **Mark as sent**. If preparing failed: open it to try again |
  | Applied | **Sent. Now, wait to hear back** (or **Next: follow up** after a week), with the follow-up draft below; **I got an interview** / **They said no** |
  | Interview | What it is and when (Tailr reminds you the day before), **Get ready for it** with **Practise for the interview**, which links to Interview prep (`/apply/<kit>?tab=interview`), or **Prepare interview answers**, which prepares an application first; then **I got an offer** / **They said no**. After the date: **How did it go?** |
  | Offer | Congratulations, and three things to check before saying yes |
  | Not successful | **Not this time**, said kindly; **Look at other jobs** or **Reopen it** (back to Applied if it was sent, otherwise Saved) |

- **Notes and contact** (folded; it opens by itself only once it's sent and has something
  in it): who you're talking to and their email (used by **Open in email**), notes,
  anything coming up (while applied or with an offer), and **Applied on** (which you can
  correct). Saved as you type; anything still waiting is sent when you leave.
- **History** (folded): added, each move, next steps, follow-ups.
- **About the job** (beside it on wide screens): where, pay, type, when it was posted,
  saved and applied.
- **Remove from Applications**, once it's past Preparing (asks first: "Remove it, with its
  notes?").

## Follow-up nudges

- **A week after applying**, if you haven't followed up, Tailr sends a notification:
  "Follow up with Selat Pay?", which opens the application's page.
- **Draft a follow-up** writes a short email (under 110 words) from your tailored cover
  letter, or your profile's headline and summary. It may add one line on why you fit, from
  those words only. Every number must appear in that source, and there are no placeholders.
  If not, or if the AI is unavailable, a plain template is used instead. A Bahasa Malaysia
  kit gets a Malay note.
- Copy it, **Open in email** (to the contact's address if you saved one), then **I've sent
  it**.
- **Next steps**: the day before a next step with a date, a notification:
  "Technical interview: Selat Pay", with the time in your time zone.

The scheduler checks every 15 minutes (`tracker.send_nudges`). Each nudge is sent once;
changing the next step's date re-arms its reminder.

## This week (on Home) and what employers ask for (on Jobs)

**This week** is one line on Home, under Needs you now: "2 of 5 applications sent", a
slot per application aimed for (filled as you send), "4 days in a row", and **Change goal**
(opens **Your weekly goal**).

- **Weekly goal**: applications marked applied since Monday (your time zone) against
  your weekly goal (5 unless you change it, 1 to 50).
- **Days in a row** (shown from two days): days in a row you checked your new jobs
  (opening Home or Jobs counts, once your search settings are set). Days with no daily
  update scheduled (days off in your search settings, or a paused update) neither count nor
  break it, and today only breaks it once it's over.

**What employers ask for** (Market Pulse), below the list on the Jobs page, from the jobs
Tailr matched to you in the last seven days, with no AI involved. One line sums it up
("From the 23 jobs Tailr found for you in the last 7 days. 9 of them match you 70% or
more."); the parts are folded behind **Show the details**:

- **Skills they ask for**, with the share of jobs and whether your profile shows each one
  (the rest are worth learning);
- **Typical pay** (the middle of what ads state, to the nearest RM 100) when at least three
  ads state pay, next to the minimum in your search settings;
- **Where you'd work** (on-site, hybrid, remote, not stated);
- **Hiring the most**.

Until there are at least three matched jobs in the week, it says it fills in once Tailr
has found a few ("(2 so far)").

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/applications` | The board: every application with its job, fit and kit status, and counts |
| POST | `/api/v1/applications` | Track a match (`match_id`, optional `stage`) |
| GET | `/api/v1/applications/{id}` | One application with its history |
| PATCH | `/api/v1/applications/{id}` | Move (`stage`, `position`) or edit; only sent fields change, `null` clears |
| DELETE | `/api/v1/applications/{id}` | Remove from the tracker |
| POST | `/api/v1/applications/{id}/follow-up/draft` | Draft a truthful follow-up email (202, a [background task](10-background-work.md); saved on the application and notified) |
| POST | `/api/v1/applications/{id}/follow-up/done` | Record that you followed up |
| GET | `/api/v1/momentum` | Weekly goal, streak (with this week's days) and funnel |
| PUT | `/api/v1/momentum/goal` | Set the weekly goal |
| GET | `/api/v1/momentum/pulse` | Market Pulse |

Job and kit responses carry `application` (`id`, `stage`, `applied_at`) so their pages show
where the job stands.

## Data

- `applications`: one per user and job, with stage, board position, the furthest stage
  reached, dates, contact, notes, and follow-up state (due, nudged, done, last draft).
- `application_events`: the history.
- `goals`: the weekly target per user.
- `activity_days`: one row per local day the user checked their jobs.

## Code

- Backend: `app/modules/tracker/` (`service.py` the board and moves, `followup.py` the
  draft and its truth check, `nudges.py` and `tasks.py` the reminders),
  `app/modules/momentum/` (`streak.py`, `pulse.py`, `service.py`).
- Frontend: `src/features/tracker/` (`TrackerPage` with the folder: `Folder`,
  `StageGroup`, `FolderRow`, `RowMenu`, `SentStamp`; `ApplicationPage` with the stage cards
  in `components/detail/now/`; `NeedsYou` for Home; pure logic in `board.ts` and
  `next.ts`), `src/features/momentum/` (goal dialog, Market Pulse),
  `src/features/today/WeekLine.tsx`, plus the tracker row on the job page and **I've
  applied** on Your application.
