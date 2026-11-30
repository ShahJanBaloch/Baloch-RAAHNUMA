from __future__ import annotations

from datetime import date

import pytest

from app.engines.matching import recommend_opportunities
from app.schemas import MatchingWeights
from tests.conftest import make_opportunity, make_student

TODAY = date(2026, 11, 28)


def test_fully_matching_profile_ranks_high_and_is_eligible():
    result = recommend_opportunities(make_student(), [make_opportunity()], today=TODAY)
    assert result.evaluated_count == 1
    assert result.excluded_not_eligible == 0
    assert len(result.recommendations) == 1

    rec = result.recommendations[0]
    assert rec.opportunity_id == 101
    assert rec.eligibility_status == "ELIGIBLE"
    assert rec.relevance_score >= 80
    assert rec.missing_requirements == []
    factors = {item.factor: item for item in rec.matched_factors}
    assert factors["education"].score == 1.0
    assert factors["academic"].score == 1.0
    assert factors["skills"].score == 1.0
    assert "not a prediction" in result.disclaimer


def test_partial_skill_coverage_lowers_the_score_but_stays_eligible():
    opportunity = make_opportunity(
        id=102,
        required_skills=["JavaScript", "SQL", "React"],
        skill_match="any",
    )
    full = recommend_opportunities(make_student(), [make_opportunity()], today=TODAY)
    partial = recommend_opportunities(make_student(), [opportunity], today=TODAY)

    rec = partial.recommendations[0]
    assert rec.eligibility_status == "ELIGIBLE"
    skills = next(item for item in rec.matched_factors if item.factor == "skills")
    assert skills.score == pytest.approx(2 / 3, abs=1e-3)
    assert rec.relevance_score < full.recommendations[0].relevance_score


def test_missing_profile_information_is_reported_not_scored():
    student = make_student(
        cgpa=None,
        age=None,
        district=None,
        province=None,
        interests=[],
        degree_programme=None,
        field_of_study=None,
    )
    result = recommend_opportunities(student, [make_opportunity()], today=TODAY)
    rec = result.recommendations[0]
    assert rec.eligibility_status == "POTENTIALLY_ELIGIBLE"
    assert "cgpa" in result.missing_profile_information
    assert "interests" in result.missing_profile_information
    assert "district" in result.missing_profile_information
    factors = {item.factor for item in rec.matched_factors}
    assert "academic" not in factors
    assert "field_of_interest" not in factors
    assert "geography" not in factors


def test_irrelevant_opportunity_is_excluded_by_default():
    irrelevant = make_opportunity(
        id=900,
        title="Accounting Trainee",
        category="Finance",
        description="Accounting internship for commerce graduates.",
        education_level="Master",
        required_skills=["Accounting"],
        eligible_districts=[],
    )
    result = recommend_opportunities(make_student(), [irrelevant], today=TODAY)
    assert result.excluded_not_eligible == 1
    assert result.recommendations == []


def test_include_ineligible_keeps_failed_opportunities_last():
    failing = make_opportunity(
        id=901,
        title="Rust Engineering Internship",
        required_skills=["Rust"],
        skill_match="all",
    )
    result = recommend_opportunities(
        make_student(), [make_opportunity(), failing], include_ineligible=True, today=TODAY
    )
    assert result.excluded_not_eligible == 0
    assert [rec.opportunity_id for rec in result.recommendations] == [101, 901]
    failed = result.recommendations[-1]
    assert failed.eligibility_status == "NOT_ELIGIBLE"
    assert "Required skills" in failed.missing_requirements


def test_eligible_opportunities_outrank_potential_ones():
    potential = make_opportunity(id=202, unknown_criteria=["min_percentage"])
    result = recommend_opportunities(
        make_student(), [potential, make_opportunity()], today=TODAY
    )
    assert result.recommendations[0].opportunity_id == 101
    assert result.recommendations[0].eligibility_status == "ELIGIBLE"
    assert result.recommendations[1].eligibility_status == "POTENTIALLY_ELIGIBLE"


def test_deadline_in_the_past_is_not_eligible():
    expired = make_opportunity(id=303, deadline="2026-10-20")
    result = recommend_opportunities(make_student(), [expired], today=TODAY)
    assert result.excluded_not_eligible == 1
    assert result.recommendations == []


def test_custom_weights_are_normalised():
    weights = MatchingWeights(
        education=0.4, academic=0.2, field_of_interest=0.1, skills=0.1, geography=0.0
    )
    result = recommend_opportunities(
        make_student(), [make_opportunity()], weights=weights, today=TODAY
    )
    assert sum(result.weights.values()) == pytest.approx(1.0)
    assert result.weights["education"] == pytest.approx(0.5, abs=1e-3)
    rec = result.recommendations[0]
    assert rec.eligibility_status == "ELIGIBLE"


def test_zero_weights_are_rejected():
    with pytest.raises(ValueError):
        MatchingWeights(
            education=0, academic=0, field_of_interest=0, skills=0, geography=0
        )


def test_limit_caps_recommendations_but_not_the_evaluation_count():
    opportunities = [make_opportunity(id=1), make_opportunity(id=2)]
    result = recommend_opportunities(make_student(), opportunities, limit=1, today=TODAY)
    assert result.evaluated_count == 2
    assert len(result.recommendations) == 1


def test_text_similarity_can_be_disabled():
    result = recommend_opportunities(
        make_student(), [make_opportunity()], use_text_similarity=False, today=TODAY
    )
    field = next(
        item for item in result.recommendations[0].matched_factors
        if item.factor == "field_of_interest"
    )
    assert "text similarity" not in field.reason


def test_matching_endpoint_returns_ranked_envelope(client):
    response = client.post(
        "/api/v1/matching/recommend",
        json={
            "student": {
                "educationLevel": "Bachelor",
                "cgpa": 3.5,
                "district": "Quetta",
                "skills": ["JavaScript", "SQL"],
                "interests": ["software development"],
            },
            "opportunities": [
                {
                    "id": 1,
                    "title": "Software Engineering Internship",
                    "description": "Web development with JavaScript and SQL.",
                    "educationLevel": "Bachelor",
                    "minCgpa": 3.0,
                    "requiredSkills": ["JavaScript", "SQL"],
                    "eligibleDistricts": ["Quetta"],
                    "sourceUrl": "https://example.edu.pk/internship",
                    "verificationStatus": "verified",
                }
            ],
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["recommendations"][0]["eligibility_status"] == "ELIGIBLE"
    assert "recommendation(s) from" in body["message"]


def test_matching_endpoint_requires_a_corpus(client):
    response = client.post(
        "/api/v1/matching/recommend", json={"student": {"educationLevel": "Bachelor"}}
    )
    assert response.status_code == 422
    body = response.json()
    assert body["success"] is False
    assert body["error"]["code"] == "VALIDATION_ERROR"