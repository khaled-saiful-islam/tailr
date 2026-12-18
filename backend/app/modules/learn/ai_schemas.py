"""What the AI returns for Learn. Validated, then checked, before anything is stored."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Label = Literal["just_released", "worth_learning", "hot", "becoming_standard", "cutting_edge"]
Depth = Literal["new", "using", "building"]
Quality = Literal["ok", "ad", "listicle", "thin", "paywalled", "not_ai"]
Cost = Literal["free", "free_tier", "paid"]


class Assessment(BaseModel):
    """One pass per post: is it worth learning, for whom, and how big."""

    learnable: bool
    quality: Quality
    label: Label
    label_reason: str
    groups: list[str] = Field(default_factory=list)
    for_everyone: bool = False
    depth: Depth
    big_score: int
    topics: list[str] = Field(default_factory=list)


class SettingsGuess(BaseModel):
    wanted_group: str | None = None
    current_group: str | None = None
    depth: Depth
    topics: list[str] = Field(default_factory=list)


class SummaryDraft(BaseModel):
    sentences: list[str]


class ExplainerDraft(BaseModel):
    title: str
    what_it_is: str
    why_it_matters: str
    example: str
    key_points: list[str]


class ToolDraft(BaseModel):
    tool: str
    cost: Cost
    note: str | None = None
    sources: list[int] = Field(default_factory=list)


class StepDraft(BaseModel):
    title: str
    detail: str
    code: str | None = None
    sources: list[int] = Field(default_factory=list)


class LabDraft(BaseModel):
    title: str
    goal: str
    you_need: list[ToolDraft]
    steps: list[StepDraft]
    check: list[str]
    interview: str


class Unsupported(BaseModel):
    index: int
    reason: str
    # "subject": a claim about the real world (product, command, feature, number, event).
    # "exercise": something the reader makes up in a lab (a file name, sample data, a prompt).
    about: Literal["subject", "exercise"] = "subject"


class Verdict(BaseModel):
    unsupported: list[Unsupported] = Field(default_factory=list)
