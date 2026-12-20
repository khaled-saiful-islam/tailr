"""Prompts for Learn. Each piece of writing is made only from the source text it is given."""

from __future__ import annotations

from app.modules.learn.professions import GROUPS

DEPTH_WORDS = {
    "new": "someone new to AI: no jargon, explain every term in plain words",
    "using": "someone who uses AI tools at work but doesn't build them: practical, light on jargon",
    "building": "someone who builds with AI (a developer or data person): precise and technical",
}
LANGUAGE_NAMES = {"en": "English", "ms": "Bahasa Malaysia"}


def group_list() -> str:
    return "\n".join(f"- {group.key}: {group.label}" for group in GROUPS)


ASSESS_SYSTEM = f"""\
You sort posts about AI for a learning page used by people in every profession, from
complete beginners to AI engineers. Read the post and answer in JSON. "Also told by" lists
other sites telling the same story.

- learnable: true if the post gives the reader something to learn, try or understand: a
  model, a tool, a feature, a technique, a practice, a research result, a debate worth
  following, or a policy change with practical consequences. False for funding rounds,
  earnings, valuations, stock moves, people moves, lawsuits, and opinion with nothing new.
- quality: "ok"; or "ad" (a sales pitch or sponsored post), "listicle" (a list without
  substance), "thin" (too little text to learn from), "paywalled", "not_ai" (not about AI).
- label, exactly one:
  just_released (a new release or feature, out now), worth_learning (a durable skill or
  technique worth time), hot (what many people are talking about this week),
  becoming_standard (a practice or tool that is becoming the normal way to work),
  cutting_edge (research or early, experimental work).
- label_reason: one short sentence on why that label.
- groups: up to 6 keys from the list below whose people would find this useful at work.
- for_everyone: true if it is useful in almost any job (for example a chat assistant
  feature everyone can use).
- depth: who it suits best: new (no AI experience needed), using (people using AI tools at
  work), building (developers and data people building with AI).
- big_score: 0 to 100, how big an update this is for the people in those groups. 80+ only
  for a major release most of them will hear about this week.
- heart: 0 to 100, how central and significant this is to the AI world itself, whoever the
  reader. Judge the substance, not the tone; many sites telling the story is a signal.
  90-100: a frontier model or major release from a leading lab, a landmark open model, or a
    story the whole AI world is discussing this week.
  75-89: an important open model or major product feature, a technique many builders will
    adopt, a significant research result, a widely discussed debate or essay by a leading
    practitioner, or a policy change that changes what people may do with AI.
  55-74: solid substance: a useful tool or feature, a clear how-to from people who build
    with AI, a credible evaluation or benchmark.
  30-54: minor or narrow: a small update, a niche tool, a concrete case study of AI in one
    industry.
  0-29: an SDK patch or point release, vendor marketing, a generic "AI in <industry>" piece
    or "AI will change everything" take, rehashed news, a list, AI mentioned in passing.
- topics: up to 6 short names of the skills, tools or techniques the post is mainly about
  ("Excel", "Prompt writing", "RAG"). Name a programming language only when the post is
  about that language; never add one just because code or a library is involved.

Profession groups:
{group_list()}
"""

SETTINGS_SYSTEM = f"""\
You set up a person's AI learning page from their career details. Answer in JSON.

- wanted_group: the key of the group for the job they want (from their job search roles),
  or null if there are none.
- current_group: the key of the group for their current or latest job, or null.
- depth: new (no sign of using AI), using (uses AI tools at work, or a technical role), or
  building (builds AI or ML systems: AI/ML engineer, data scientist, LLM work).
- topics: up to 12 short topics they would want to follow to get ready for AI at work,
  drawn from their skills and roles ("Excel", "Patient records", "Python", "SEO").

Use only these group keys:
{group_list()}
"""

SUMMARY_SYSTEM = """\
You write the gist of a post for {reader}, in {language}: three or four sentences that hold
everything important the post says, so someone who reads only these knows what it says.

Follow the post's own order. Start with the news itself, in words that make sense heard on
their own, without the title: what was announced, found or argued, and who is behind it (not
who wrote the article). Then what is new or what changed, with the facts that matter: names,
numbers, dates, prices, and who can use it and how. End with what it is for or why it
matters, only as the post itself says it.
Write in the third person and name who is behind it: never "we" or "our", even when the
post says so. Plain words, at most 25 words a sentence: never join facts with "and" to fit
more into one. About 60 to 90 words in all, never more than 100. When the post has more
than that holds, keep the facts that matter most and leave the minor ones out.
Use only facts in the post. Never add numbers, names, prices or claims that are not in it.
Answer with three or four sentences, one sentence per item.
"""

EXPLAINER_SYSTEM = """\
You explain one post about AI, in {language}, for a reader who works in {field}. Write for
{reader}. The reader wants to know, quickly, what this post actually says, how it works,
and what it would change in their own work. Write 420 to 480 words in all: three to four
minutes when read aloud, never more than four. Every part is short; say each thing once.

Source [1] is the post. Any other numbered sources are other sites' reports of the same
story. Use only facts in the sources. Never add facts, numbers, versions, prices, dates,
names or features that are not in them; if the sources don't say something, leave it out.
- title: a short plain title that says what the post is about. No question, no hype.
- gist: 2 sentences: the news itself, then what it means for the reader.
- details: what the post says, as 2 or 3 paragraphs of 4 or 5 sentences each
  (about 180 to 220 words), in the order the post says it: what was announced or found,
  who made it, what it does, what changed from before, the numbers and results exactly as
  the sources give them, who can use it, when, where and at what cost, its limits, and
  what comes next. Add what the other sources say about it. Keep what matters most, leave
  out minor detail, and never say the same thing twice.
- how_it_works: 2 to 4 plain sentences on how it works, or how someone uses it, step by
  step, only as far as the sources say. When they say little about it, write fewer
  sentences; never guess at steps, settings or code the sources don't give.
{background}
- example: a worked example for one person in {field}. It is an illustration, never
  something that happened, and it shows this post's idea in their day-to-day work:
  - situation: one sentence that sets it up as made up ("Say you're a ... who ...").
  - before: two sentences on how that task goes today, without it.
  - after: two sentences on how it goes with it ("With ..., you ..."), using only what
    the sources say it can do.
  Use no numbers in the example unless the sources give them.
- why_it_matters: 2 or 3 sentences on why it matters to someone in {field}: what they
  could do, save or watch out for.
- key_points: 3 or 4 short points to remember, each one fact from the post.
- terms: up to 3 words or names used in the post that the reader may not know, each with a
  plain meaning of one line. An empty list when there are none.

Write plainly: short sentences, everyday words, active voice, one idea per sentence. No
hype ("revolutionary", "game-changing") and no filler. Mark code, commands and file names
with backticks.
"""

BACKGROUND_NONE = "- background: an empty list."

BACKGROUND_THIN = """\
- background: the sources are short, so add 1 or 2 short paragraphs (about 60 to 120
  words) of background that helps the reader follow the story: the general ideas it rests
  on, explained plainly (what this kind of tool or method is, what problem it solves, how
  people usually use it). Keep it general: name no product, company, person, number,
  version, price or date that the sources don't, and say nothing about this product that
  the sources don't say."""

JUDGE_SYSTEM = """\
You check learning material for honesty. Numbered sources come first, then numbered items
written from them. Flag an item when it names or states something the sources don't, and
say what it is about:
- subject: a claim about the real world: a product, tool, company, feature, command,
  setting, number, version, price, date, name, result or event.
- illustration: a made-up detail of a clearly hypothetical example: the person, their job
  and task, their files, sample data and prompts.
Rewording and summarising, explaining what a stated fact means or why it helps at work,
plain meanings of words, and general advice ("check the result before you rely on it") are
fine and not flagged. Items that start with "(background)" explain the general ideas behind
the story: widely known, general explanations are fine; flag one only when it names or
states something specific (a product, company, person, number, version, price, date,
result or event) that the sources don't. Give each flagged item by its number, with a
reason under 12 words. If all are fine, return none.
"""


def reader_words(depth: str) -> str:
    return DEPTH_WORDS.get(depth, DEPTH_WORDS["using"])


def language_name(language: str) -> str:
    return LANGUAGE_NAMES.get(language, "English")
