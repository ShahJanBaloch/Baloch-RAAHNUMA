"""Weighted, explainable opportunity relevance scoring.

The score is a weighted average over the factors that can actually be scored.
Factors are renormalised when the opportunity does not state a requirement or
the student did not provide the matching detail, so a missing value never
silently becomes a full score or a zero.
"""

from __future__ import annotations

from datetime import date

from app import catalog
from app.engines.eligibility import DISCLAIMER, evaluate_eligibility, utc_now_iso
from app.normalize import (
    EDUCATION_RANK,
    is_wildcard_scope,
    join_list,
    normalize,
    text_matches,
    token_set,
)
from app.schemas import (
    EligibilityResult,
    FactorScore,
    MatchingResult,
    MatchingWeights,
    OpportunityRules,
    Recommendation,
    StudentProfile,
)
from app.text import tfidf_cosine, token_coverage

_ELIGIBILITY_ORDER = {
    "ELIGIBLE": 0,
    "POTENTIALLY_ELIGIBLE": 1,
    "NEEDS_MORE_INFORMATION": 2,
    "NOT_ELIGIBLE": 3,
}

_FACTOR_LABEL = {
    "education": "education requirement",
    "academic": "academic record",
    "field_of_interest": "field of interest",
    "skills": "skills",
    "geography": "location",
}

_NATIONAL_SCOPE = {"pakistan", "all pakistan", "national", "nationwide", "all"}
_INTERNATIONAL_SCOPE = {"international", "abroad", "overseas", "global"}


def _skill_key(value: str) -> str:
    return catalog.canonical_key(value) or normalize(value)


def _student_focus_text(student: StudentProfile) -> str:
    parts = list(student.interests)
    if student.field_of_study:
        parts.append(student.field_of_study)
    if student.degree_programme:
        parts.append(student.degree_programme)
    return " ".join(parts)


def _opportunity_focus_text(opportunity: OpportunityRules) -> str:
    parts = [opportunity.title, opportunity.category, opportunity.description, opportunity.location]
    parts.extend(opportunity.tags)
    return " ".join(item for item in parts if item)


def _education_factor(
    student: StudentProfile, opportunity: OpportunityRules, weight: float
) -> tuple[FactorScore | None, str | None]:
    required = opportunity.education_level
    if not required or required == "Any":
        return None, None
    if not student.education_level:
        return None, "education_level"
    required_rank = EDUCATION_RANK.get(required, 0)
    student_rank = EDUCATION_RANK.get(student.education_level, 0)
    if student_rank >= required_rank:
        score = 1.0
        reason = f"{student.education_level} meets the {required} minimum."
    else:
        gap = required_rank - student_rank
        score = max(0.0, 1.0 - 0.35 * gap)
        reason = f"{student.education_level} is below the {required} minimum."
    return FactorScore(factor="education", weight=weight, score=round(score, 3), reason=reason), None


def _academic_factor(
    student: StudentProfile, opportunity: OpportunityRules, weight: float
) -> tuple[FactorScore | None, str | None]:
    thresholds = [value for value in (opportunity.min_cgpa, opportunity.min_percentage) if value is not None]
    if not thresholds:
        return None, None

    scale = student.cgpa_scale or 4.0
    effective_cgpa = student.cgpa * (4.0 / scale) if student.cgpa is not None else None
    percentage = student.percentage
    if percentage is None and student.cgpa is not None:
        percentage = student.cgpa / scale * 100

    scores: list[float] = []
    parts: list[str] = []
    missing = None

    if opportunity.min_cgpa is not None:
        if effective_cgpa is None:
            missing = "cgpa"
        elif effective_cgpa + 1e-9 >= opportunity.min_cgpa:
            scores.append(1.0)
            parts.append(f"CGPA {student.cgpa:.2f} meets the {opportunity.min_cgpa:.2f} minimum")
        else:
            scores.append(max(0.0, effective_cgpa / opportunity.min_cgpa))
            parts.append(f"CGPA {student.cgpa:.2f} is below the {opportunity.min_cgpa:.2f} minimum")

    if opportunity.min_percentage is not None:
        if percentage is None:
            missing = "percentage"
        elif percentage + 1e-9 >= opportunity.min_percentage:
            scores.append(1.0)
            parts.append(f"{percentage:.1f}% meets the {opportunity.min_percentage:.1f}% minimum")
        else:
            scores.append(max(0.0, percentage / opportunity.min_percentage))
            parts.append(f"{percentage:.1f}% is below the {opportunity.min_percentage:.1f}% minimum")

    if not scores:
        return None, missing or "cgpa"

    score = sum(scores) / len(scores)
    return FactorScore(factor="academic", weight=weight, score=round(score, 3), reason="; ".join(parts)), None


def _field_factor(
    student: StudentProfile,
    opportunity: OpportunityRules,
    weight: float,
    use_similarity: bool,
) -> tuple[FactorScore | None, str | None]:
    student_text = _student_focus_text(student)
    opportunity_text = _opportunity_focus_text(opportunity)
    if not student_text:
        return None, "interests"
    if not opportunity_text:
        return None, None

    coverage = token_coverage(token_set(student_text), token_set(opportunity_text))
    cosine = tfidf_cosine(student_text, opportunity_text) if use_similarity else 0.0
    score = 0.7 * coverage + 0.3 * cosine if use_similarity else coverage
    reason = (
        f"{coverage:.0%} of the student's interest terms appear in the listing"
        + (f"; text similarity {cosine:.2f}" if use_similarity else "")
        + "."
    )
    return FactorScore(
        factor="field_of_interest", weight=weight, score=round(min(1.0, score), 3), reason=reason
    ), None


def _skills_factor(
    student: StudentProfile, opportunity: OpportunityRules, weight: float
) -> tuple[FactorScore | None, str | None]:
    required = opportunity.required_skills
    if not required:
        return None, None
    if not student.skills:
        return None, "skills"

    student_keys = {_skill_key(item) for item in student.skills}
    matched = [item for item in required if _skill_key(item) in student_keys]
    missing = [item for item in required if _skill_key(item) not in student_keys]
    score = len(matched) / len(required)
    reason = f"{len(matched)} of {len(required)} required skills matched"
    if missing:
        reason += f"; missing: {join_list(missing)}"
    reason += "."
    return FactorScore(factor="skills", weight=weight, score=round(score, 3), reason=reason), None


def _geography_score(student: StudentProfile, opportunity: OpportunityRules) -> tuple[float, str] | None:
    districts = opportunity.eligible_districts
    provinces = opportunity.eligible_provinces
    scope = opportunity.geographic_scope or ""
    scope_norm = normalize(scope)

    if not districts and not provinces and not scope and not opportunity.district:
        return None

    if districts and not is_wildcard_scope(districts):
        if student.district and any(text_matches(student.district, item) for item in districts):
            return 1.0, f"{student.district} is a listed eligible district."
        if student.district:
            return 0.0, f"{student.district} is outside the listed eligible districts."

    if opportunity.district and student.district and text_matches(student.district, opportunity.district):
        return 1.0, f"The opportunity is located in the student's district ({student.district})."

    if provinces and not is_wildcard_scope(provinces):
        if student.province and any(text_matches(student.province, item) for item in provinces):
            return 0.85, f"{student.province} is a listed eligible province."
        if student.province:
            return 0.2, f"{student.province} is outside the listed eligible provinces."

    if scope_norm in _NATIONAL_SCOPE:
        return 0.7, "The opportunity is open across Pakistan."
    if scope_norm in _INTERNATIONAL_SCOPE:
        return 0.4, "The opportunity is international, so local proximity does not apply."
    if scope and (student.province and text_matches(student.province, scope)
                  or student.district and text_matches(student.district, scope)):
        return 0.85, f"The student's location falls within the published scope ({scope})."
    if scope:
        return 0.35, f"The published scope is {scope}, which does not clearly include the student's location."
    return 0.5, "The listing has a location but no district-level restriction."


def _geography_factor(
    student: StudentProfile, opportunity: OpportunityRules, weight: float
) -> tuple[FactorScore | None, str | None]:
    if not student.district and not student.province and (
        opportunity.district or opportunity.eligible_districts or opportunity.geographic_scope
    ):
        return None, "district"
    outcome = _geography_score(student, opportunity)
    if outcome is None:
        return None, None
    score, reason = outcome
    return FactorScore(factor="geography", weight=weight, score=round(score, 3), reason=reason), None


def _missing_requirements(eligibility: EligibilityResult) -> list[str]:
    labels: list[str] = []
    for rule in eligibility.results:
        if rule.status in ("FAILED", "MISSING_INFORMATION", "MANUAL_REVIEW"):
            if rule.rule not in labels:
                labels.append(rule.rule)
    return labels


def _explain(
    factors: list[FactorScore],
    eligibility: EligibilityResult,
    missing_fields: list[str],
) -> str:
    if eligibility.status == "NOT_ELIGIBLE":
        failed = [rule.rule for rule in eligibility.results if rule.status == "FAILED"]
        return "Not suitable as published: " + join_list(failed[:3]) + " does not match the student's profile."

    if not factors:
        return (
            "There is not enough profile information to rank this opportunity yet. "
            "Complete the missing fields to receive a meaningful score."
        )

    ranked = sorted(factors, key=lambda item: item.weight * item.score, reverse=True)
    strengths = [_FACTOR_LABEL[item.factor] for item in ranked if item.score >= 0.7][:3]
    if eligibility.status == "ELIGIBLE":
        prefix = "Meets every published eligibility rule."
    elif eligibility.status == "POTENTIALLY_ELIGIBLE":
        prefix = "Likely relevant, but some criteria still need confirmation."
    else:
        prefix = "Possibly relevant, but the published criteria could not be fully evaluated."

    if strengths:
        prefix += f" Strongest fit: {join_list(strengths)}."
    if missing_fields:
        prefix += f" Missing profile details: {join_list(missing_fields[:4])}."
    return prefix


def recommend_opportunities(
    student: StudentProfile,
    opportunities: list[OpportunityRules],
    *,
    weights: MatchingWeights | None = None,
    limit: int = 10,
    include_ineligible: bool = False,
    use_text_similarity: bool = True,
    today: date | None = None,
) -> MatchingResult:
    weights = weights or MatchingWeights()
    normalised = weights.normalized()

    missing_profile: list[str] = []
    scored: list[tuple[Recommendation, EligibilityResult]] = []
    excluded = 0

    for opportunity in opportunities:
        eligibility = evaluate_eligibility(student, opportunity, today=today)
        if eligibility.status == "NOT_ELIGIBLE" and not include_ineligible:
            excluded += 1
            continue

        factors: list[FactorScore] = []
        factor_missing: list[str] = []

        for factor, missing in (
            _education_factor(student, opportunity, normalised["education"]),
            _academic_factor(student, opportunity, normalised["academic"]),
            _field_factor(student, opportunity, normalised["field_of_interest"], use_text_similarity),
            _skills_factor(student, opportunity, normalised["skills"]),
            _geography_factor(student, opportunity, normalised["geography"]),
        ):
            if factor is not None:
                factors.append(factor)
            if missing and missing not in missing_profile:
                missing_profile.append(missing)
            if missing and missing not in factor_missing:
                factor_missing.append(missing)

        if factors:
            total_weight = sum(item.weight for item in factors)
            relevance = sum(item.weight * item.score for item in factors) / total_weight * 100
        else:
            relevance = 0.0

        recommendation = Recommendation(
            opportunity_id=opportunity.id,
            title=opportunity.title,
            organization=opportunity.organization,
            category=opportunity.category,
            relevance_score=round(relevance, 1),
            eligibility_status=eligibility.status,
            matched_factors=factors,
            missing_requirements=_missing_requirements(eligibility),
            recommendation_explanation=_explain(factors, eligibility, factor_missing),
            eligibility=eligibility,
            source_url=opportunity.source_url,
            source_checked_on=opportunity.source_checked_on.isoformat() if opportunity.source_checked_on else None,
            deadline=opportunity.deadline.isoformat() if opportunity.deadline else None,
            is_expired=bool(opportunity.deadline and opportunity.deadline < (today or date.today())),
            is_demo=opportunity.is_demo,
        )
        scored.append((recommendation, eligibility))

    scored.sort(
        key=lambda item: (
            _ELIGIBILITY_ORDER[item[0].eligibility_status],
            -item[0].relevance_score,
            str(item[0].opportunity_id),
        )
    )

    return MatchingResult(
        generated_at=utc_now_iso(),
        weights={key: round(value, 3) for key, value in normalised.items()},
        missing_profile_information=missing_profile,
        recommendations=[item[0] for item in scored[:limit]],
        evaluated_count=len(opportunities),
        excluded_not_eligible=excluded,
        disclaimer=(
            DISCLAIMER
            + " Relevance is a rule-based similarity score between the profile and the published listing; "
            "it is not a prediction of selection."
        ),
    )