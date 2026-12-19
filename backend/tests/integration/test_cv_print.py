"""Every CV design, printed by the real renderer and read back the way a parser reads it.

A positioned element is painted after the page's other text, so a PDF can look right and
still read wrong. These tests print each design and check the text order in the file.
They need the renderer container and are skipped without it.
"""

from __future__ import annotations

import re

import httpx
import pypdfium2 as pdfium
import pytest

from app.core.config import get_settings
from app.modules.cv.content import content_from_profile
from app.modules.cv.render import cv_html
from app.modules.cv.schemas import TEMPLATES, CvOptions
from app.modules.kits.render import to_pdf
from app.modules.profile.document import (
    CertificationDraft,
    LanguageDraft,
    ProfileDocument,
    ProjectDraft,
    YearMonth,
    draft_to_document,
)
from tests.factories import sample_draft

ROLES_IN_ORDER = [
    "Selat Pay",
    "Built a RAG assistant",
    "Cut model-serving cost",
    "Led a team of 4",
    "Responsible for evaluation",
    "Rimba Commerce",
    "Shipped a recommendation model",
]
WHOLE_CV_IN_ORDER = {
    "awesome": [
        "Nur Aina Rahman",
        "Senior AI Engineer",
        "aina.rahman@example.com",
        "AI engineer with 6 years",
        "Experience",
        *ROLES_IN_ORDER,
        "Projects",
        "Open Bahasa Embeddings",
        "Skills",
        "PyTorch",
        "Languages",
        "Malay",
        "Education",
        "Universiti Malaya",
        "Certifications",
        "AWS Certified Machine Learning",
    ],
    "pragmatic": [
        "Nur Aina Rahman",
        "Senior AI Engineer",
        "aina.rahman@example.com",
        "AI engineer with 6 years",
        "Skills",
        "PyTorch",
        "Languages",
        "Malay",
        "Experience",
        *ROLES_IN_ORDER,
        "Projects",
        "Open Bahasa Embeddings",
        "Education",
        "Universiti Malaya",
        "Certifications",
        "AWS Certified Machine Learning",
    ],
}


@pytest.fixture
def renderer() -> None:
    try:
        httpx.get(f"{get_settings().renderer_url}/health", timeout=3).raise_for_status()
    except httpx.HTTPError:
        pytest.skip("the renderer container isn't running")


def _document() -> ProfileDocument:
    draft = sample_draft()
    return draft_to_document(
        draft.model_copy(
            update={
                "projects": [ProjectDraft(name="Open Bahasa Embeddings", role="Maintainer")],
                "certifications": [
                    CertificationDraft(
                        name="AWS Certified Machine Learning",
                        issuer="Amazon",
                        issued=YearMonth(year=2022),
                    )
                ],
                "languages": [
                    LanguageDraft(name="Malay", proficiency="native"),
                    LanguageDraft(name="English", proficiency="fluent"),
                ],
            }
        )
    )


async def _pages(template: str) -> list[str]:
    """The printed CV's text, page by page, in the order the file stores it."""
    document = _document()
    html = cv_html(
        document,
        content_from_profile(document),
        CvOptions(),
        template=template,
        accent="jade",
    )
    pdf = pdfium.PdfDocument(await to_pdf(html))
    pages = []
    for page in pdf:
        textpage = page.get_textpage()
        pages.append(re.sub(r"\s+", " ", textpage.get_text_range()))
        textpage.close()
        page.close()
    pdf.close()
    return pages


def _assert_in_order(text: str, items: list[str]) -> None:
    """Case aside: some designs set headlines and titles in capitals."""
    text = text.casefold()
    cursor = 0
    for item in items:
        found = text.find(item.casefold(), cursor)
        assert found >= 0, f"{item!r} is missing or out of order"
        cursor = found + len(item)


@pytest.mark.usefixtures("renderer")
@pytest.mark.parametrize("template", TEMPLATES)
async def test_printed_cvs_read_in_order(template: str) -> None:
    pages = await _pages(template)
    # Page one carries the first role: no design prints its header alone.
    assert "selat pay" in pages[0].casefold()
    text = " ".join(pages)
    _assert_in_order(text, WHOLE_CV_IN_ORDER.get(template, ROLES_IN_ORDER))
