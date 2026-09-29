"""ACG Metric 2 routes."""
from __future__ import annotations

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from api.schemas.acg.metric2 import (
    CandidatesResponse,
    ExplainResponse,
    InitialPlanResponse,
    OptionsResponse,
    ResultsResponse,
    SavedResponse,
    SetHeuristicRequest,
    SetInitialStateRequest,
    SetOptionRequest,
)
from api.schemas.acg.start import GraphPayload
from api.services.acg import metric2_service

router = APIRouter(prefix="/api/acg/metric2", tags=["acg-metric2"])


@router.get("/graph", response_model=GraphPayload)
def graph() -> GraphPayload:
    return GraphPayload(**metric2_service.read_graph())


@router.get("/candidates", response_model=CandidatesResponse)
def candidates() -> CandidatesResponse:
    return CandidatesResponse(**metric2_service.list_candidates())


@router.post("/initial-state", response_model=SavedResponse)
def initial_state(body: SetInitialStateRequest) -> SavedResponse:
    metric2_service.set_initial_state(body.nodes)
    return SavedResponse(saved=True)


@router.get("/initial-plan", response_model=InitialPlanResponse)
def initial_plan() -> InitialPlanResponse:
    return InitialPlanResponse(**metric2_service.read_initial_plan())


@router.post("/initial-plan/explain", response_model=ExplainResponse)
def initial_plan_explain() -> ExplainResponse:
    return ExplainResponse(explanation=metric2_service.explain_initial_plan())


@router.post("/heuristic", response_model=SavedResponse)
def set_heuristic(body: SetHeuristicRequest) -> SavedResponse:
    metric2_service.check_prereqs()
    metric2_service.set_heuristic(body.choice)
    return SavedResponse(saved=True)


@router.post("/analyze")
def analyze() -> StreamingResponse:
    metric2_service.check_prereqs()
    return StreamingResponse(
        metric2_service.analyze_stream(),
        media_type="text/event-stream",
    )


@router.get("/options", response_model=OptionsResponse)
def options() -> OptionsResponse:
    return OptionsResponse(options=metric2_service.generate_options())


@router.post("/option", response_model=SavedResponse)
def set_option(body: SetOptionRequest) -> SavedResponse:
    metric2_service.check_prereqs()
    metric2_service.set_option(body.raw)
    return SavedResponse(saved=True)


@router.post("/continue")
def continue_analysis() -> StreamingResponse:
    metric2_service.check_prereqs()
    return StreamingResponse(
        metric2_service.continue_stream(),
        media_type="text/event-stream",
    )


@router.get("/results", response_model=ResultsResponse)
def results() -> ResultsResponse:
    return ResultsResponse(**metric2_service.read_results())
