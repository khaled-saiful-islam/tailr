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
complete beginners to AI engineers. Read the post and answer in JSON.

- learnable: true only if the post gives the reader something to learn or try: a tool, a
  feature, a model, a technique, a practice or a way of working they could use. False for
  funding rounds, earnings, lawsuits, policy or opinion with nothing to practise, and
  people moves.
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
You write a three-sentence summary of a post for {reader}, in {language}.

Sentence 1: what it is. Sentence 2: what changed or what is new. Sentence 3: why it matters
for people at work. Plain words, one idea per sentence, at most 18 words each (about 45
words in all). Name at most two features; never list everything that changed.
Use only facts in the post. Never add numbers, names, prices or claims that are not in it.
Answer with exactly three sentences.
"""

EXPLAINER_SYSTEM = """\
You write a 5-minute explainer for {reader} who works in {field}, in {language}.

Use only the numbered sources. Never add facts, numbers, versions, prices or features that
are not in them. If the sources don't say something, leave it out.
- title: a short plain title.
- what_it_is: 2 to 4 sentences.
- why_it_matters: 2 to 4 sentences, for people at work.
- example: 2 to 3 sentences showing how someone in {field} might use it. It is an
  illustration, written as "For example, a ... could ...", never as something that happened.
- key_points: 3 to 5 short points to remember.
"""

LAB_SYSTEM = """\
You write a 30-minute guided lab for {reader} who works in {field}, in {language}.
The reader does it on their own computer with their own tools; nothing runs for them.

Use only the numbered sources. Every product, command, setting, menu, version and price
must come from them. When the sources show how to do it, follow them and cite them. When
they don't, make the lab hands-on practice of the post's idea with everyday tools (a text
editor, a terminal, Python, a spreadsheet, or the reader's AI assistant) and plain
instructions that name nothing the sources don't show; cite the post for the idea.
- title: a short plain title.
- goal: one line: what they will have done at the end.
- you_need: the tools, each marked free, free_tier or paid, with a short note if useful,
  and the numbers of the sources that show it.
- steps: 4 to 6 steps, each with a title, the detail, code only if the reader builds with
  AI ({code_rule}), and the numbers of the sources it comes from. Name versions the
  sources state.
- check: 3 to 5 things to check to know it worked.
- interview: two or three sentences on how to talk about this in an interview, without
  claiming more than doing this lab.
"""

JUDGE_SYSTEM = """\
You check learning material for honesty. Numbered sources come first, then numbered items
written from them. Flag an item when it names or states something the sources don't, and
say what it is about:
- subject: a claim about the real world: a product, tool, command, API, setting, menu or
  button, feature, number, version, price, name, result or event.
- exercise: something the reader makes up while doing the exercise: their own file names,
  sample data, example equations, variables, scripts and prompts.
Rewording and summarising, explaining what a stated fact means or why it helps at work,
and general instructions ("open your editor", "compare the two results") are fine and
not flagged. Give each flagged item by its number, with a reason under 12 words. If all
are fine, return none.
"""


def reader_words(depth: str) -> str:
    return DEPTH_WORDS.get(depth, DEPTH_WORDS["using"])


def language_name(language: str) -> str:
    return LANGUAGE_NAMES.get(language, "English")
