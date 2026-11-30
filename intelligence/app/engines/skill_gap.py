"""Transparent skill-gap analysis with curated learning recommendations."""

from __future__ import annotations

from app import catalog
from app.engines.eligibility import utc_now_iso
from app.normalize import normalize
from app.schemas import LearningResource, SkillGapResult, SkillRecommendation

DISCLAIMER = (
    "Coverage measures keyword overlap between the listed student skills and the provider's required skills. "
    "It is not a probability of employment, admission or scholarship selection."
)

_PRIORITY_ORDER = {"High": 0, "Medium": 1, "Low": 2}


def _key(value: str) -> str:
    return catalog.canonical_key(value) or normalize(value)


def _display(value: str) -> str:
    return catalog.display_name(value)


def _priority(index: int, entry: dict | None, prerequisite_of_missing: bool, in_preferred_field: bool) -> str:
    score = 0
    if index < 2:
        score += 2
    if prerequisite_of_missing:
        score += 2
    if entry and entry.get("importance") == "core":
        score += 1
    if in_preferred_field:
        score += 2
    if score >= 4:
        return "High"
    if score >= 1:
        return "Medium"
    return "Low"


def _reason(
    index: int,
    prerequisite_of_missing: bool,
    unlocks: list[str],
    in_preferred_field: bool,
    preferred_field: str | None,
    entry: dict | None,
) -> str:
    parts: list[str] = []
    if index < 2:
        parts.append("Listed among the first requirements of this opportunity")
    if prerequisite_of_missing and unlocks:
        parts.append(f"Prerequisite for {', '.join(unlocks[:3])}")
    if in_preferred_field and preferred_field:
        parts.append(f"Commonly expected in {preferred_field} roles")
    if entry and entry.get("importance") == "core" and not parts:
        parts.append("Core skill for this kind of work")
    if not entry:
        parts.append("No curated learning path yet; confirm the expected level with the provider")
    if not parts:
        parts.append("Required by the target opportunity")
    return "; ".join(parts) + "."


def analyze_skill_gap(
    student_skills: list[str],
    required_skills: list[str],
    *,
    preferred_career_field: str | None = None,
    opportunity_title: str | None = None,
) -> SkillGapResult:
    student_keys = {_key(item) for item in student_skills}
    required_keys = [_key(item) for item in required_skills]

    matched = [skill for skill, key in zip(required_skills, required_keys) if key in student_keys]
    missing = [skill for skill, key in zip(required_skills, required_keys) if key not in student_keys]

    coverage = round(len(matched) / len(required_skills) * 100, 1) if required_skills else None

    missing_keys = {_key(skill) for skill in missing}
    recommendations: list[tuple[SkillRecommendation, int]] = []
    covered: set[str] = set(student_keys)

    for index, skill in enumerate(missing):
        key = _key(skill)
        if key in covered:
            continue
        covered.add(key)
        entry = catalog.skill_entry(skill)
        unlocks = [other for other in missing if key in {_key(item) for item in catalog.prerequisites(other)}]
        missing_prereqs = [
            name for name in catalog.prerequisites(skill) if _key(name) not in student_keys
        ]
        in_field = catalog.field_relevance(skill, preferred_career_field)
        priority = _priority(index, entry, bool(unlocks), in_field)
        recommendation = SkillRecommendation(
            skill=skill,
            display_name=_display(skill),
            priority=priority,
            reason=_reason(index, bool(unlocks), unlocks, in_field, preferred_career_field, entry),
            prerequisites=missing_prereqs,
            resources=[LearningResource(**resource) for resource in catalog.resources(skill)],
        )
        recommendations.append((recommendation, index))

    # Add missing prerequisites that are not themselves required, so the learning
    # order is actionable (e.g. JavaScript before React).
    for skill in list(missing):
        for prereq in catalog.prerequisites(skill):
            key = _key(prereq)
            if key in covered or key in missing_keys:
                continue
            covered.add(key)
            entry = catalog.skill_entry(prereq)
            in_field = catalog.field_relevance(prereq, preferred_career_field)
            recommendations.append(
                (
                    SkillRecommendation(
                        skill=prereq,
                        display_name=_display(prereq),
                        priority="High" if entry else "Medium",
                        reason=f"Prerequisite for {_display(skill)}; learn it first.",
                        prerequisites=[],
                        resources=[LearningResource(**resource) for resource in catalog.resources(prereq)],
                    ),
                    len(recommendations),
                )
            )

    recommendations.sort(key=lambda item: (_PRIORITY_ORDER[item[0].priority], item[1]))

    return SkillGapResult(
        matched_skills=matched,
        missing_skills=missing,
        coverage_percentage=coverage,
        coverage_note=(
            f"{len(matched)} of {len(required_skills)} required skills are already listed"
            + (f" for {opportunity_title}." if opportunity_title else ".")
        ),
        recommendations=[item[0] for item in recommendations[:10]],
        preferred_career_field=preferred_career_field,
        evaluated_at=utc_now_iso(),
        disclaimer=DISCLAIMER,
    )