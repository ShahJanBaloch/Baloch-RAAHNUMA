"""Eligibility endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.api.deps import get_backend, require_service_key
from app.engines.eligibility import evaluate_eligibility
from app.schemas import (
    BatchEligibilityEnvelope,
    BatchEligibilityResult,
    EligibilityBatchRequest,
    EligibilityCheckRequest,
    EligibilityEnvelope,
)

router = APIRouter(
    prefix="/api/v1/eligibility",
    tags=["eligibility"],
    dependencies=[Depends(require_service_key)],
)


@router.post(
    "/check",
    response_model=EligibilityEnvelope,
    summary="Evaluate one student against one opportunity",
)
def check(payload: EligibilityCheckRequest, request: Request) -> EligibilityEnvelope:
    opportunity = payload.opportunity
    if opportunity is None:
        opportunity = get_backend(request).get_opportunity(payload.opportunity_id)
    result = evaluate_eligibility(payload.student, opportunity)
    return EligibilityEnvelope(message=f"Eligibility assessed: {result.status}.", data=result)


@router.post(
    "/batch",
    response_model=BatchEligibilityEnvelope,
    summary="Evaluate one student against several opportunities",
)
def batch(payload: EligibilityBatchRequest, request: Request) -> BatchEligibilityEnvelope:
    results = [evaluate_eligibility(payload.student, opportunity) for opportunity in payload.opportunities]

    counts: dict[str, int] = {}
    summary: list[str] = []
    for result in results:
        counts[result.status] = counts.get(result.status, 0) + 1
        for field in result.missing_information:
            if field not in summary:
                summary.append(field)
        for item in result.manual_review:
            if item not in summary:
                summary.append(item)

    data = BatchEligibilityResult(student_summary=summary, counts=counts, results=results)
    return BatchEligibilityEnvelope(
        message=f"Evaluated {len(results)} opportunities.",
        data=data,
    )