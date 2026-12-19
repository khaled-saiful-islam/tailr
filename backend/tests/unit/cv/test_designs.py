"""The six CV designs: which exist, and what the newer ones draw."""

from __future__ import annotations

import importlib.util
import re
from datetime import UTC, datetime
from pathlib import Path
from types import ModuleType

import pytest
from pydantic import ValidationError

from app.modules.cv import render
from app.modules.cv.content import content_from_profile
from app.modules.cv.render import FONTS, cv_html
from app.modules.cv.schemas import TEMPLATES, CvOptions, CvUpdate
from app.modules.profile.document import (
    BulletDraft,
    CertificationDraft,
    ExperienceDraft,
    LanguageDraft,
    ProfileDocument,
    ProjectDraft,
    YearMonth,
    draft_to_document,
)
from tests.factories import sample_draft

TEMPLATE_DIR = Path(__file__).parents[3] / "app" / "modules" / "cv" / "templates"
VERSIONS = Path(__file__).parents[3] / "alembic" / "versions"
NEW_DESIGNS = ("recital", "awesome", "pragmatic")
WITH_ICONS = {"awesome", "pragmatic"}  # contact icons beside real text, hidden from readers
PHOTO = b"webp bytes"  # the design only embeds it


def _text(html: str) -> str:
    """What a parser reads: the body's text, in document order, without the styles.

    Inline tags join their text ("<b>Exp</b>erience" reads "Experience"); others break it.
    """
    body = html.split("<body>", 1)[1]
    joined = re.sub(r"</?(?:span|b|a)\b[^>]*>", "", body)
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", joined))


@pytest.fixture
def full() -> ProfileDocument:
    """A profile with every optional section filled in."""
    draft = sample_draft()
    projects = [
        ProjectDraft(
            name="Open Bahasa Embeddings",
            role="Maintainer",
            url="github.com/aina/obe",
            bullets=[BulletDraft(text="Released Malay sentence embeddings used by 300 teams.")],
        )
    ]
    certifications = [
        CertificationDraft(
            name="AWS Certified Machine Learning", issuer="Amazon", issued=YearMonth(year=2022)
        )
    ]
    languages = [
        LanguageDraft(name="Malay", proficiency="native"),
        LanguageDraft(name="English", proficiency="fluent"),
    ]
    return draft_to_document(
        draft.model_copy(
            update={"projects": projects, "certifications": certifications, "languages": languages}
        )
    )


@pytest.fixture
def bare() -> ProfileDocument:
    """Only a name and one role: no photo, links, summary, projects or extras."""
    draft = sample_draft()
    basics = draft.basics.model_copy(update={"links": [], "summary": None, "phone": None})
    role = ExperienceDraft(
        title="Barista",
        company="Kopi Kita",
        start=YearMonth(year=2024),
        current=True,
        bullets=[BulletDraft(text="Served 200 customers a day.")],
    )
    return draft_to_document(
        draft.model_copy(
            update={
                "basics": basics,
                "experiences": [role],
                "education": [],
                "skills": [],
                "languages": [],
            }
        )
    )


def _render(
    document: ProfileDocument, template: str, *, photo: bool = False, **options: object
) -> str:
    return cv_html(
        document,
        content_from_profile(document),
        CvOptions.model_validate(options),
        template=template,
        accent="jade",
        photo=PHOTO if photo else None,
    )


def test_the_six_designs() -> None:
    assert TEMPLATES == ("meridian", "ledger", "recital", "broadsheet", "awesome", "pragmatic")
    assert set(FONTS) == set(TEMPLATES)
    for template in TEMPLATES:
        assert (TEMPLATE_DIR / f"{template}.html").is_file()
    for retired in ("atelier", "monogram", "transit"):
        assert not (TEMPLATE_DIR / f"{retired}.html").exists()


@pytest.mark.parametrize("retired", ["atelier", "monogram", "transit", "poster"])
def test_unknown_designs_are_refused(retired: str) -> None:
    with pytest.raises(ValidationError):
        CvUpdate(version=1, template=retired)  # type: ignore[arg-type]


HEAD = ["Nur Aina Rahman", "Senior AI Engineer"]
CONTACT = ["aina.rahman@example.com", "linkedin.com/in/ainarahman"]
SUMMARY = ["AI engineer with 6 years"]
EXPERIENCE_TITLE_FIRST = [
    "Experience",
    "Selat Pay",
    "Built a RAG assistant",
    "Machine Learning Engineer",
    "Rimba Commerce",
]
PROJECTS = ["Projects", "Open Bahasa Embeddings"]
SKILLS = ["Skills", "PyTorch"]
EDUCATION = ["Education", "Universiti Malaya"]
CERTIFICATIONS = ["Certifications", "AWS Certified Machine Learning"]
LANGUAGES = ["Languages", "Malay"]
# Each design's reading order, as a parser meets it.
READING_ORDER = {
    "recital": HEAD
    + CONTACT
    + SUMMARY
    + EXPERIENCE_TITLE_FIRST
    + PROJECTS
    + SKILLS
    + EDUCATION
    + CERTIFICATIONS
    + LANGUAGES,
    # Awesome: the organisation leads each entry; languages close the skills table.
    "awesome": HEAD
    + CONTACT
    + SUMMARY
    + ["Experience", "Selat Pay", "Senior AI Engineer", "Built a RAG assistant"]
    + ["Rimba Commerce", "Machine Learning Engineer", "Shipped a recommendation model"]
    + PROJECTS
    + SKILLS
    + LANGUAGES
    + EDUCATION
    + CERTIFICATIONS,
    # Pragmatic: the stack first, then the roles, each title before its company.
    "pragmatic": HEAD
    + CONTACT
    + SUMMARY
    + SKILLS
    + LANGUAGES
    + ["Experience", "Senior AI Engineer", "Selat Pay", "Built a RAG assistant"]
    + ["Machine Learning Engineer", "Rimba Commerce", "Shipped a recommendation model"]
    + PROJECTS
    + EDUCATION
    + CERTIFICATIONS,
}


def _assert_in_order(text: str, items: list[str]) -> None:
    cursor = 0
    for item in items:
        found = text.find(item, cursor)
        assert found >= 0, f"{item!r} is missing or out of order"
        cursor = found + len(item)


@pytest.mark.parametrize("template", NEW_DESIGNS)
@pytest.mark.parametrize("photo", [False, True])
def test_new_designs_read_in_order(template: str, photo: bool, full: ProfileDocument) -> None:
    html = _render(full, template, photo=photo)
    _assert_in_order(_text(html), READING_ORDER[template])
    assert ("data:image/webp;base64," in html) is photo
    # Everything is real text: no drawn words, nothing moved out of reading order.
    if template in WITH_ICONS:
        svgs = re.findall(r"<svg[^>]*>", html)
        assert svgs
        assert all('aria-hidden="true"' in svg for svg in svgs)
    else:
        assert "<svg" not in html
    assert not re.search(r"(?<![-\w])order\s*:|-reverse|grid-area|float\s*:\s*right", html)


@pytest.mark.parametrize("template", NEW_DESIGNS)
def test_new_designs_leave_out_what_is_missing(template: str, bare: ProfileDocument) -> None:
    text = _text(_render(bare, template))
    assert "Barista" in text
    assert "Kopi Kita" in text
    for missing in ("Projects", "Certifications", "Languages", "Skills", "Education", "None"):
        assert missing not in text


@pytest.mark.parametrize("template", NEW_DESIGNS)
def test_new_designs_hide_sections_and_print_letter(template: str, full: ProfileDocument) -> None:
    html = _render(full, template, hidden_sections=["projects", "skills"], paper="Letter")
    text = _text(html)
    assert "Open Bahasa Embeddings" not in text
    assert "Skills" not in text
    assert "size: Letter" in html
    malay = _text(_render(full, template, language="ms"))
    assert "Pengalaman" in malay
    assert "Pendidikan" in malay


def test_new_designs_bring_their_own_fonts(full: ProfileDocument) -> None:
    assert "font-family: 'Bodoni Moda'" in _render(full, "recital")
    assert "font-family: 'Source Sans 3'" in _render(full, "awesome")
    assert "font-family: 'Inter'" in _render(full, "pragmatic")


# Still variable: these two change their letterforms with the type size (optical size), which
# one static file per weight can't do.
VARIABLE_FAMILIES = {"Newsreader", "Bodoni Moda"}


@pytest.mark.parametrize("template", TEMPLATES)
def test_fonts_are_static_where_they_can_be(template: str, full: ProfileDocument) -> None:
    """One file per weight: a PDF embeds those as real fonts, not drawn (Type 3) glyphs,
    which some parsers read without the spaces between words."""
    faces = re.findall(r"@font-face \{[^}]*\}", _render(full, template))
    assert faces
    for face in faces:
        family = re.search(r"font-family: '([^']+)'", face)
        assert family is not None
        if family.group(1) not in VARIABLE_FAMILIES:
            assert re.search(r"font-weight: \d+;", face), face


@pytest.mark.parametrize("template", TEMPLATES)
def test_list_markers_stay_in_reading_order(template: str, full: ProfileDocument) -> None:
    """A positioned element prints after the rest of the page's text, so no bullet is one."""
    style = _render(full, template).split("</style>", 1)[0]
    for selector, rules in re.findall(r"([^{}]*)\{([^{}]*)\}", style):
        if re.search(r"\bli\b", selector):
            assert not re.search(r"position\s*:\s*(absolute|relative)", rules), selector


def _footer(html: str) -> str:
    return _text("<body>" + html.split('<footer class="footer">', 1)[1].split("</footer>", 1)[0])


def test_awesome_signs_each_page_with_the_day_it_was_made(
    full: ProfileDocument, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(render, "utcnow", lambda: datetime(2026, 3, 5, tzinfo=UTC))
    html = _render(full, "awesome")
    assert _footer(html).split() == ["March", "2026", "Nur", "Aina", "Rahman", "·", "Résumé"]
    # Printed after the page's text, so a parser meets it last.
    assert html.index('<footer class="footer">') > html.index("AWS Certified Machine Learning")
    assert _footer(_render(full, "awesome", language="ms")).startswith("Mac 2026 ")


def test_pragmatic_bolds_the_figures_and_escapes_the_rest(full: ProfileDocument) -> None:
    role = full.experiences[0]
    bullet = role.bullets[0].model_copy(update={"text": "Cut <script>costs</script> by 38%."})
    roles = [role.model_copy(update={"bullets": [bullet]}), *full.experiences[1:]]
    html = _render(full.model_copy(update={"experiences": roles}), "pragmatic")
    assert "Cut &lt;script&gt;costs&lt;/script&gt; by <b>38%</b>." in html
    assert "<b>12%</b>" in html  # Rimba Commerce: raised add-to-cart by 12%
    assert "<script>" not in html


def _migration(revision: str) -> ModuleType:
    path = next(VERSIONS.glob(f"*_{revision}_*.py"))
    spec = importlib.util.spec_from_file_location(f"cv_designs_{revision}", path)
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_stored_cvs_move_to_the_nearest_new_design() -> None:
    first = _migration("d1a7c3e5f902")
    assert first.revision == "d1a7c3e5f902"
    assert first.down_revision == "bf7f574ae1f9"
    assert first.MOVED == {"atelier": "transit", "monogram": "recital"}
    latest = _migration("a6d2e8f4c135")
    assert latest.revision == "a6d2e8f4c135"
    assert latest.down_revision == "b7e3f9a5d246"
    assert latest.MOVED == {"transit": "pragmatic"}
    assert latest.ADDED == ("awesome", "pragmatic")
    assert latest.FALLBACK == "meridian"
    # Every design ever stored ends on one that still exists.
    for old in (*first.MOVED, *latest.MOVED):
        new = first.MOVED.get(old, old)
        assert latest.MOVED.get(new, new) in TEMPLATES
