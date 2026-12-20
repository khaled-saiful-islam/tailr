"""What the AI returns for Learn. Validated, then checked, before anything is stored."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Label = Literal["just_released", "worth_learning", "hot", "becoming_standard", "cutting_edge"]
Depth = Literal["new", "using", "building"]
Quality = Literal["ok", "ad", "listicle", "thin", "paywalled", "not_ai"]


class Assessment(BaseModel):
    """One pass per post: is it worth learning, for whom, how big, and how central to AI."""

    learnable: bool
    quality: Quality
    label: Label
    label_reason: str
    groups: list[str] = Field(default_factory=list)
    for_everyone: bool = False
    depth: Depth
    big_score: int
    # 0-100: how central and significant the post is to the AI world (the rubric is in
    # `prompts.ASSESS_SYSTEM`). Clamped when stored.
    heart: int
    topics: list[str] = Field(default_factory=list)


class SettingsGuess(BaseModel):
    wanted_group: str | None = None
    current_group: str | None = None
    depth: Depth
    topics: list[str] = Field(default_factory=list)


class SummaryDraft(BaseModel):
    sentences: list[str]


class ExampleDraft(BaseModel):
    """A worked example from the reader's field: made up, and framed as one."""

    situation: str
    before: str
    after: str


class TermDraft(BaseModel):
    term: str
    meaning: str


class ExplainerDraft(BaseModel):
    title: str
    gist: str
    details: list[str] = Field(default_factory=list)  # paragraphs: the post in full
    how_it_works: str
    background: list[str] = Field(default_factory=list)  # paragraphs, for a short story
    example: ExampleDraft
    why_it_matters: str
    key_points: list[str]
    terms: list[TermDraft] = Field(default_factory=list)


class Unsupported(BaseModel):
    index: int
    reason: str
    # "subject": a claim about the real world (product, feature, number, event).
    # "illustration": a made-up detail of the example (the person, their files, sample data).
    about: Literal["subject", "illustration"] = "subject"


class Verdict(BaseModel):
    unsupported: list[Unsupported] = Field(default_factory=list)
