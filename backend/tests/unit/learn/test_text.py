from __future__ import annotations

from app.modules.learn import checks
from app.modules.learn.text import (
    bounded,
    canonical_url,
    fingerprint,
    hostname,
    is_doc_link,
    mentions_ai,
    plain,
    readable,
    same_story,
    strip_front_matter,
    tidy,
)


def test_canonical_url_gives_one_spelling_per_page() -> None:
    assert (
        canonical_url("http://www.Example.com//blog/post/?utm_source=x&b=2&a=1&ref=hn#top")
        == "https://example.com/blog/post?a=1&b=2"
    )
    assert canonical_url("https://example.com") == "https://example.com/"
    assert canonical_url("https://example.com:8443/a/") == "https://example.com:8443/a"
    assert hostname("https://www.Simonwillison.net/2026/") == "simonwillison.net"


def test_fingerprints_find_the_same_story_on_two_sites() -> None:
    a = fingerprint("OpenAI releases GPT-6 with a new agents API for developers")
    b = fingerprint("GPT-6 released by OpenAI, with new agents API for developers")
    c = fingerprint("Google launches Gemini 4 for Workspace")
    assert same_story(a, b)
    assert not same_story(a, c)
    # Short titles must match exactly.
    assert same_story(fingerprint("Llama 5"), fingerprint("Llama 5!"))
    assert not same_story(fingerprint("Llama 5"), fingerprint("Llama 6"))
    assert not same_story("", a)


def test_mentions_ai() -> None:
    assert mentions_ai(None, "How nurses use ChatGPT for handovers")
    assert mentions_ai("Retrieval with RAG and embeddings")
    assert not mentions_ai("Quarterly payroll changes in 2027", None)
    assert not mentions_ai("A brain-drain story")  # "ai" inside a word doesn't count


def test_readable_keeps_the_article_and_its_doc_links() -> None:
    html = """
    <html><body>
      <nav><a href="/docs/nav">Docs in the menu</a> Menu text</nav>
      <article>
        <h1>Gemini in Sheets</h1>
        <p>You can now ask Gemini to build a formula from a sentence.</p>
        <ul><li>Open a sheet</li><li>Open a sheet</li></ul>
        <script>tracking()</script>
        <a href="/docs/sheets/gemini">Read the guide</a>
        <a href="https://example.com/pricing">Pricing</a>
        <a href="https://example.com/post">This page</a>
      </article>
    </body></html>
    """
    text, links = readable(html, "https://example.com/post", 2_000)
    assert "Gemini in Sheets" in text
    assert "• Open a sheet" in text
    assert text.count("Open a sheet") == 1
    assert "tracking" not in text
    assert "Menu text" not in text
    assert links == [{"url": "https://example.com/docs/sheets/gemini", "text": "Read the guide"}]
    assert readable("<html></html>", "https://example.com", 100)[0] == ""


def test_small_text_helpers() -> None:
    assert plain("<p>Hello <b>there</b></p>", 100) == "Hello there"
    assert bounded("a\u00a0\u00a0b\n\n\n\nc", 100) == "a b\n\nc"
    readme = "---\nlicense: mit\n---\n# Model\n![badge](x.png) <img src='x'> Use it."
    assert strip_front_matter(readme).split() == ["#", "Model", "Use", "it."]
    assert is_doc_link("https://ai.google.dev/gemini-api/docs/quickstart")
    assert not is_doc_link("https://example.com/blog/hello")
    assert tidy([" Python ", "python", "", "x" * 60, "SQL"], limit=2) == ["Python", "x" * 40]


def test_checks_leave_out_what_the_sources_dont_say() -> None:
    sources = "Ollama 0.40.2 adds tool calling. See https://ollama.com/blog/tools. It took 3 weeks."
    assert checks.problem("It took 3 weeks.", sources, []) is None
    assert checks.problem("It costs RM 99 a month.", sources, []) == (
        "used a number not in the sources (99)"
    )
    assert checks.problem("Install 0.41.0 today.", sources, []) is not None
    assert checks.problem("Install 0.40.2 today.", sources, []) is None
    assert checks.problem("Read https://evil.example/x", sources, []) == (
        "linked to a page not in the sources"
    )
    assert checks.problem("Read https://ollama.com/blog/tools.", sources, []) is None
    assert checks.problem("Ask [your manager] first.", sources, []) is not None
    assert checks.problem("x = [1, 2]", sources, [], prose=False) is None
    text, removed = checks.keep_supported(
        "Ollama adds tool calling. It is used by 4,000 teams. It took 3 weeks.", sources, []
    )
    assert removed == 1
    assert text == "Ollama adds tool calling. It took 3 weeks."
