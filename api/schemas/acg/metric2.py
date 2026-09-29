"""Pydantic models for the /api/acg/metric2 routes."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class CandidatesResponse(BaseModel):
    """Nodes the user may mark as initially compromised (goal node excluded)."""
    nodes: list[str]
    goal: str | None = None


class SetInitialStateRequest(BaseModel):
    nodes: list[str] = Field(min_length=1)


class SavedResponse(BaseModel):
    saved: bool


class SetHeuristicRequest(BaseModel):
    choice: Literal["with", "without"]


class Option(BaseModel):
    label: str
    raw: str


class OptionsResponse(BaseModel):
    options: list[Option]


class SetOptionRequest(BaseModel):
    raw: str = Field(min_length=1)


class PlanStep(BaseModel):
    index: int
    action: str


class PlanHighlights(BaseModel):
    node_ids: list[str] = Field(default_factory=list)
    edge_ids: list[str] = Field(default_factory=list)
    cve_ids: list[str] = Field(default_factory=list)


class InitialPlanResponse(BaseModel):
    steps: list[PlanStep] = Field(default_factory=list)
    cost: int | None = None
    highlights: PlanHighlights = Field(default_factory=PlanHighlights)


class ExplainResponse(BaseModel):
    explanation: str


class ResultsResponse(BaseModel):
    explanation: str
    initial_plan: list[PlanStep] = Field(default_factory=list)
    final_plan: list[PlanStep] = Field(default_factory=list)
    initial_cost: int | None = None
    final_cost: int | None = None
    initial_highlights: PlanHighlights = Field(default_factory=PlanHighlights)
    final_highlights: PlanHighlights = Field(default_factory=PlanHighlights)
