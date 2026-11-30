"""Skill-gap endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import require_service_key
from app.engines.skill_gap import analyze_skill_gap
from app.schemas import SkillGapEnvelope, SkillGapRequest

router = APIRouter(
    prefix="/api/v1/skills",
    tags=["skills"],
    dependencies=[Depends(require_service_key)],
)


@router.post(
    "/analyze",
    response_model=SkillGapEnvelope,
    summary="Compare student skills with an opportunity's required skills",
)
def analyze(payload: SkillGapRequest) -> SkillGapEnvelope:
    result = analyze_skill_gap(
        payload.student_skills,
        payload.required_skills,
        preferred_career_field=payload.preferred_career_field,
        opportunity_title=payload.opportunity_title,
    )
    if result.coverage_percentage is None:
        message = "No required skills were provided."
    else:
        message = f"Skill coverage is {result.coverage_percentage}%."
    return SkillGapEnvelope(message=message, data=result)