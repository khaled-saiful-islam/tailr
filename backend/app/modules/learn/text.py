"""Pure text helpers: canonical links, same-story fingerprints, readable text from pages."""

from __future__ import annotations

import hashlib
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from selectolax.lexbor import LexborHTMLParser

from app.modules.sources.text import html_to_text

_TRACKING = re.compile(r"^(utm_|mc_|fbclid$|gclid$|ref$|ref_src$)", re.I)
_STOPWORDS = frozenset(
    [
        "a",
        "an",
        "and",
        "are",
        "as",
        "at",
        "be",
        "by",
        "for",
        "from",
        "has",
        "have",
        "how",
        "in",
        "into",
        "is",
        "it",
        "its",
        "new",
        "now",
        "of",
        "on",
        "or",
        "our",
        "the",
        "their",
        "this",
        "to",
        "was",
        "what",
        "when",
        "why",
        "will",
        "with",
        "you",
        "your",
    ]
)
_AI_WORDS = re.compile(
    r"(?<![\w-])(ai|a\.i\.|genai|llms?|gpt[\w.-]*|chatgpt|copilot|gemini|gemma|claude|openai|"
    r"anthropic|deepmind|mistral|mixtral|llama|qwen\w*|deepseek|grok|kimi|hugging ?face|"
    r"ollama|vllm|mcp|nlp|machine learning|deep learning|neural|chatbots?|agents?|agentic|"
    r"generative|artificial intelligence|automation|prompts?|language models?|"
    r"foundation models?|frontier models?|open[- ]weights?|open models?|reasoning models?|"
    r"multimodal|inference|fine-?tun(?:e|es|ed|ing)|next-token|interpretability|"
    r"transformers?|embeddings?|rag)(?![\w-])",
    re.I,
)
_DROP_TAGS = "script, style, noscript, nav, header, footer, aside, form, svg, iframe, button"


def canonical_url(url: str) -> str:
    """One spelling per page: https, no www, no tracking parameters, no fragment."""
    parts = urlsplit(url.strip())
    host = (parts.hostname or "").lower().removeprefix("www.")
    if parts.port and parts.port not in (80, 443):
        host = f"{host}:{parts.port}"
    query = urlencode(
        sorted(
            (k, v)
            for k, v in parse_qsl(parts.query, keep_blank_values=False)
            if not _TRACKING.match(k)
        )
    )
    path = re.sub(r"/{2,}", "/", parts.path or "/")
    if len(path) > 1:
        path = path.rstrip("/")
    return urlunsplit(("https", host, path, query, ""))[:600]


def without_tracking(url: str) -> str:
    """The same address without tracking parameters (utm_..., ref): nothing else changes."""
    parts = urlsplit(url.strip())
    kept = [
        (k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if not _TRACKING.match(k)
    ]
    return urlunsplit(parts._replace(query=urlencode(kept)))


def hostname(url: str) -> str:
    return (urlsplit(url).hostname or "").lower().removeprefix("www.")


def site_key(prefix: str, host: str, limit: int = 48) -> str:
    """`prefix:host` in at most `limit` characters. A name too long to fit is cut and ends
    with a short hash of the whole name, so two long names never share a key."""
    key = f"{prefix}:{host}"
    if len(key) <= limit:
        return key
    digest = hashlib.blake2s(host.encode(), digest_size=4).hexdigest()
    return f"{key[: limit - len(digest) - 1]}~{digest}"


def fingerprint(title: str) -> str:
    """The title's meaningful words, sorted: two sites telling one story share most of them."""
    words = re.findall(r"[a-z0-9][a-z0-9.+#-]*", title.casefold())
    # Single digits matter ("Llama 5" is not "Llama 6"); other one-letter words don't.
    tokens = {w.strip(".-") for w in words if w not in _STOPWORDS}
    kept = sorted(t for t in tokens if len(t) > 1 or t.isdigit())
    return " ".join(kept)[:400]


def same_story(a: str, b: str, *, threshold: float = 0.6) -> bool:
    """Jaccard similarity of two fingerprints; short titles need a near-exact match."""
    left, right = set(a.split()), set(b.split())
    if not left or not right:
        return False
    if min(len(left), len(right)) < 4:
        return left == right
    return len(left & right) / len(left | right) >= threshold


def mentions_ai(*texts: str | None) -> bool:
    return any(_AI_WORDS.search(text) for text in texts if text)


def plain(markup: str | None, limit: int) -> str:
    """Readable text from a snippet of HTML (feed content), bounded."""
    return html_to_text(markup)[:limit].strip()


def bounded(text: str | None, limit: int) -> str:
    text = re.sub(r"[ \t\u00a0]+", " ", text or "")
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()[:limit]


def strip_front_matter(markdown: str) -> str:
    """A README or model card without its YAML header and HTML/image clutter."""
    text = re.sub(r"\A---\n.*?\n---\n", "", markdown, flags=re.S)
    text = re.sub(r"<[^>\n]{1,400}>", " ", text)
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", text)
    return text


def readable(html: str, limit: int) -> str:
    """The article's main text, bounded."""
    tree = LexborHTMLParser(html)
    for node in tree.css(_DROP_TAGS):
        node.decompose()
    root = tree.css_first("article") or tree.css_first("main") or tree.body
    if root is None:
        return ""
    blocks: list[str] = []
    for node in root.css("h1, h2, h3, h4, p, li, pre, blockquote, td"):
        text = re.sub(r"\s+", " ", node.text(separator=" ")).strip()
        line = ("• " if node.tag == "li" else "") + text
        if len(text) >= 3 and (not blocks or blocks[-1] != line):
            blocks.append(line)
        if sum(len(b) for b in blocks) > limit:
            break
    return bounded("\n".join(blocks), limit)


def tidy(values: list[str], *, limit: int, max_length: int = 40) -> list[str]:
    """Trimmed, de-duplicated ignoring case, bounded in count and length."""
    seen: set[str] = set()
    out: list[str] = []
    for raw in values:
        value = re.sub(r"\s+", " ", str(raw)).strip()[:max_length].strip()
        if value and value.casefold() not in seen:
            seen.add(value.casefold())
            out.append(value)
    return out[:limit]
