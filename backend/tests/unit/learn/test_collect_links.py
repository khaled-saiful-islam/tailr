"""Only web links reach the pool: the page puts every post and source link in an href."""

from __future__ import annotations

from app.modules.learn.collect import web_links_only
from app.modules.learn.sources.base import RawPost


def _raw(url: str, extra: tuple[tuple[str, str], ...] = ()) -> RawPost:
    return RawPost(
        url=url,
        title="A post",
        source_key="feed:example",
        source_name="Example",
        source_kind="feed",
        extra_sources=extra,
    )


def test_a_web_link_is_kept() -> None:
    raw = _raw("https://example.com/post")
    assert web_links_only(raw) == raw


def test_a_post_whose_link_is_not_a_web_link_is_dropped() -> None:
    for url in ("javascript:alert(1)", "data:text/html,hi", "ftp://example.com/x", "/relative"):
        assert web_links_only(_raw(url)) is None


def test_other_sources_that_are_not_web_links_are_left_out() -> None:
    raw = _raw(
        "https://example.com/post",
        (("HN", "https://news.ycombinator.com/item?id=1"), ("Bad", "javascript:alert(1)")),
    )
    kept = web_links_only(raw)
    assert kept is not None
    assert kept.extra_sources == (("HN", "https://news.ycombinator.com/item?id=1"),)


def test_the_scheme_check_ignores_case() -> None:
    assert web_links_only(_raw("HTTPS://Example.com/post")) is not None
