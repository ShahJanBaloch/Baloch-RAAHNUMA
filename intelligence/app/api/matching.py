"""Matching endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.api.deps import get_backend, require_service_key
from app.engines.matching import recommend_opportunities
from app.schemas import MatchingEnvelope, MatchingRequest

router = APIRouter(
    prefix="/api/v1/matching",
    tags=["matching"],
    dependencies=[Depends(require_service_key)],
)


@router.post(
    "/recommend",
    response_model=MatchingEnvelope,
    summary="Rank published opportunities for a student profile",
)
def recommend(payload: MatchingRequest, request: Request) -> MatchingEnvelope:
    opportunities = payload.opportunities
    if not opportunities and payload.load_from_backend:
        opportunities = get_backend(request).published_opportunities()

    result = recommend_opportunities(
        payload.student,
        opportunities,
        weights=payload.weights,
        limit=payload.limit,
        include_ineligible=payload.include_ineligible,
        use_text_similarity=payload.use_text_similarity,
    )
    message = (
        f"{len(result.recommendations)} recommendation(s) from {result.evaluated_count} opportunity(ies)."
    )
    if not opportunities:
        message = "No published opportunities were available to score."
    return MatchingEnvelope(message=message, data=result)