"""One story, one post: whether two posts tell the same story, and which of them to keep.

Measured on the dev pool (December 2026: 800 ready posts, cosine similarity of their
`learn.embed` embeddings), the same story told by two sites runs 0.78-0.95: OpenAI and SD
Times on GPT-6.3 Astra 0.833, SD Times and AI Magazine 0.810, the AINews recap and SD Times
0.798, blog.google and CNBC on Gemini Helium 0.833, Meta AI and dev.meta.ai on Muse Glimmer
1.5 0.892. Every pair at 0.88 or more told one story. Under that, different stories come
close too: a weekly roundup and Gemini Helium 0.853, two AWS posts on Bedrock AgentCore
0.856, two GitHub Changelog posts on Copilot 0.811. On production (December 2026, 799 posts)
second reports and recaps of a story ran lower, 0.75-0.78 with a name in common: the AINews
recap of Gemini Titanium and Google's own post 0.7799 (shown again the day after the story was
read), Skydive 0.7796, INTELLECT-4 0.7671, Gemini Helium in Copilot 0.7574. Under 0.75 a
shared name stops meaning one story: two different NYC schools stories 0.7499, two Colorado
AI-law stories 0.7471. So two posts tell the same story when:

* their similarity is at least `STRONG`, whatever their titles say; or
* it is at least `NEAR`, they come from different sites (a site doesn't tell one story
  twice: its own posts that close are follow-ups), and both titles carry the same
  distinctive name: one with a version ("GPT-6.3", "Lyria 4", "Glimmer 1.5"), or a
  capitalised word that is neither a common word nor a name many stories carry ("Astra",
  "Helium", "Skydive"; not "Gemini", "OpenAI", "Workspace").

Of two posts telling one story, `keeper_rank` says which to keep.
"""

from __future__ import annotations

import re
import unicodedata
from datetime import datetime, timedelta

STRONG = 0.88
NEAR = 0.75
WINDOW = timedelta(days=3)  # posts found this far apart may tell one story

# Hyphens join a name ("GPT\u20116.3" is "GPT-6.3"); dashes part words ("Banana 3\u2014and").
_HYPHENS = "\u2010\u2011\u2212\ufe63\uff0d"
_DASHES = "\u2012\u2013\u2014\u2015\ufe58"
_CLEAN = str.maketrans(
    {**dict.fromkeys(_HYPHENS, "-"), **dict.fromkeys(_DASHES, " "), "\u2018": "'", "\u2019": "'"}
)
_TOKEN = re.compile(r"[^\W_]+(?:[.+-][^\W_]+)*")
_VERSION = re.compile(r"\d{1,2}(?:\.\d+)*")
_HYPHEN_BEFORE_DIGIT = re.compile(r"(?<=[^\W\d_])-(?=\d)")
_TRAILING_ZEROS = re.compile(r"(?:\.0)+$")
_MONEY = frozenset("$\u20ac\u00a3")
MIN_NAME = 3

# Words that say nothing of which story it is: function words (a number after one is not a
# version: "top 10"), the AI trade's own words, and the names (vendors, platforms, places)
# that many different stories mention.
_FUNCTION_WORDS_TEXT = """
    a an and are as at be by can could do does for from has have how if in into is it its
    just may more most new next no not now of on or our out over the their them then there
    these they this those to too up was we what when where which who why will with without
    you your all any about after again also back before best big first get gets here inside
    last meet meets one only says some than that two three four five six ten top very way
    ways week weeks year years day days today part phase step episode season chapter page
    vol under every per vs round tier level raises raised costs cost
    """
FUNCTION_WORDS = frozenset(_FUNCTION_WORDS_TEXT.split())
_TRADE_WORDS_TEXT = """
    introducing introduces announcing announces announced unveils unveiled launches launched
    launch launching releases released release debuts adds brings ships rolls rolling update
    updates updated available coming comes explained review recap roundup weekly daily news
    report guide ai a.i agi api apis llm llms gpu gpus tpu tpus cpu chip chips model models
    agent agents agentic app apps tool tools data code coding developer developers chat
    chatbot voice video image images search security safety research cloud open source
    enterprise business pro plus max mini nano lite flash ultra turbo preview beta labs lab
    studio platform system systems assistant assistants b2b b2c p2p
    """
TRADE_WORDS = frozenset(_TRADE_WORDS_TEXT.split())
_PLATFORMS_TEXT = """
    ceo cto us u.s usa uk eu un
    google alphabet deepmind gemini gemma youtube android chrome pixel workspace gmail
    openai chatgpt gpt sora codex anthropic claude meta facebook instagram whatsapp
    threads llama muse microsoft copilot azure windows bing github linkedin office teams
    foundry amazon aws alexa bedrock apple siri iphone ipad mac macos ios nvidia amd intel
    arm qualcomm tsmc samsung xai grok tesla spacex deepseek qwen alibaba baidu tencent
    bytedance huawei hugging face huggingface ibm oracle salesforce adobe
    china chinese america american europe european india japan korea britain british
    france germany california washington beijing congress senate white house trump
    musk altman zuckerberg
    monday tuesday wednesday thursday friday saturday sunday january february march april
    june july august september october november december
    """
PLATFORMS = frozenset(_PLATFORMS_TEXT.split())
COMMON = FUNCTION_WORDS | TRADE_WORDS | PLATFORMS


def _clean(title: str) -> str:
    text = unicodedata.normalize("NFKC", title).translate(_CLEAN)
    return re.sub(r"'s\b", "", text)


def _version_key(word: str, version: str = "") -> str:
    """One spelling per versioned name: "GPT-6.3", "GPT 6.3" and "gpt6.3.0" are "gpt6.3"."""
    key = _HYPHEN_BEFORE_DIGIT.sub("", (word + version).casefold())
    return _TRAILING_ZEROS.sub("", key)


def _versions(text: str) -> set[str]:
    """Names with a version: "GPT-6.3", "Qwen4", "Lyria 4", "Glimmer 1.5" (not "top 10",
    "$2 billion" or a year)."""
    found: set[str] = set()
    before = ""
    for match in _TOKEN.finditer(text):
        word = match.group()
        if word[0].isalpha() and any(c.isdigit() for c in word):
            found.add(_version_key(word))
        elif (
            _VERSION.fullmatch(word)
            and text[match.start() - 1 : match.start()] not in _MONEY
            and before.isalpha()
            and before.casefold() not in FUNCTION_WORDS
        ):
            found.add(_version_key(before, word))
        before = word
    return found - COMMON


def _capitalised(text: str) -> set[str]:
    """Capitalised words that aren't common ("Astra", "AgentCore"; not "Google", "Agents")."""
    found: set[str] = set()
    for token in _TOKEN.findall(text):
        for word in token.split("-"):
            if len(word) >= MIN_NAME and word.isalpha() and not word.islower():
                found.add(word.casefold())
    return found - COMMON


def names(title: str) -> frozenset[str]:
    """The distinctive names in a title, spelt one way."""
    text = _clean(title)
    return frozenset(_versions(text) | _capitalised(text))


def same_story(similarity: float, first: str, second: str, *, same_source: bool) -> bool:
    """Whether two posts tell one story, from their similarity and their titles."""
    if similarity >= STRONG:
        return True
    if similarity < NEAR or same_source:
        return False
    return not names(first).isdisjoint(names(second))


def keeper_rank(
    *, official: bool, heart: int | None, shown: bool, found_at: datetime
) -> tuple[bool, int, bool, float]:
    """Higher keeps the story: official first, then the higher heart (an unassessed post
    has none), then the one people have been shown, then the older."""
    return official, -1 if heart is None else heart, shown, -found_at.timestamp()
