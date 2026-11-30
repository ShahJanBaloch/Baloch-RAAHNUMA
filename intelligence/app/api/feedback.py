"""Optional feedback text-analysis endpoint (Module 8A)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import require_service_key
from app.engines.feedback_analysis import analyze_feedback
from app.schemas import FeedbackAnalysisEnvelope, FeedbackAnalysisRequest

router = APIRouter(
    prefix="/api/v1/feedback",
    tags=["feedback"],
    dependencies=[Depends(require_service_key)],
)


@router.post(
    "/analyze",
    response_model=FeedbackAnalysisEnvelope,
    summary="Group anonymous feedback into descriptive themes (small-sample aware)",
)
def analyze(payload: FeedbackAnalysisRequest) -> FeedbackAnalysisEnvelope:
    result = analyze_feedback(payload.feedback)
    if result.sample_size == 0:
        message = "No feedback to analyse."
    elif result.reliability == "insufficient_sample":
        message = "Sample too small for automated grouping; returning frequencies and original comments."
    else:
        message = f"Analysed {result.sample_size} feedback responses descriptively."
    return FeedbackAnalysisEnvelope(message=message, data=result)
