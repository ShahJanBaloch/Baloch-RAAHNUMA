from __future__ import annotations

from datetime import date

from app.engines.eligibility import evaluate_eligibility
from app.schemas import OpportunityRules, StudentProfile
from tests.conftest import make_opportunity, make_student

TODAY = date(2026, 11, 28)


def test_fully_matching_profile_is_eligible():
    result = evaluate_eligibility(make_student(), make_opportunity(), today=TODAY)
    assert result.status == "ELIGIBLE"
    assert result.counts["FAILED"] == 0
    assert result.missing_information == []
    assert result.source_url == "https://example.edu.pk/internship"
    assert result.source_checked_on == "2026-11-20"
    assert "not a guarantee" in result.disclaimer


def test_missing_age_is_not_a_match_but_stays_potential():
    student = make_student(age=None)
    result = evaluate_eligibility(student, make_opportunity(), today=TODAY)
    assert result.status == "POTENTIALLY_ELIGIBLE"
    assert "age" in result.missing_information
    age_rule = next(rule for rule in result.results if rule.rule == "Age restriction")
    assert age_rule.status == "MISSING_INFORMATION"


def test_no_evaluable_rules_needs_more_information():
    student = StudentProfile.model_validate({})
    opportunity = OpportunityRules.model_validate(
        {"id": 1, "education_level": "Bachelor", "min_cgpa": 3.0}
    )
    result = evaluate_eligibility(student, opportunity, today=TODAY)
    assert result.status == "NEEDS_MORE_INFORMATION"
    assert result.counts["MATCHED"] == 0


def test_failed_cgpa_is_not_eligible():
    result = evaluate_eligibility(make_student(cgpa=2.5), make_opportunity(), today=TODAY)
    assert result.status == "NOT_ELIGIBLE"
    cgpa_rule = next(rule for rule in result.results if rule.rule == "Minimum CGPA")
    assert cgpa_rule.status == "FAILED"


def test_missing_information_never_counts_as_success():
    student = make_student(cgpa=None)
    result = evaluate_eligibility(student, make_opportunity(), today=TODAY)
    assert result.status != "ELIGIBLE"
    assert "cgpa" in result.missing_information


def test_unknown_criterion_is_not_a_failure():
    # min_percentage is not otherwise set, so this is a genuinely unknown rule.
    opportunity = make_opportunity(unknown_criteria=["min_percentage"])
    result = evaluate_eligibility(make_student(), opportunity, today=TODAY)
    assert result.counts["FAILED"] == 0
    assert result.status == "POTENTIALLY_ELIGIBLE"
    assert "min_percentage" in result.manual_review


def test_not_applicable_criteria_are_marked():
    opportunity = make_opportunity(gender="Any")
    result = evaluate_eligibility(make_student(), opportunity, today=TODAY)
    gender_rule = next(rule for rule in result.results if rule.rule == "Gender requirement")
    assert gender_rule.status == "NOT_APPLICABLE"


def test_explicit_not_applicable_key():
    opportunity = make_opportunity(not_applicable=["nationality"])
    result = evaluate_eligibility(make_student(), opportunity, today=TODAY)
    assert any(
        rule.status == "NOT_APPLICABLE" and "nationality" in rule.rule for rule in result.results
    )


def test_skill_match_any_accepts_partial_coverage():
    opportunity = make_opportunity(
        required_skills=["JavaScript", "React", "SQL"],
        skill_match="any",
    )
    result = evaluate_eligibility(make_student(), opportunity, today=TODAY)
    skill_rule = next(rule for rule in result.results if rule.rule == "Required skills")
    assert skill_rule.status == "MATCHED"
    assert "at least one" in skill_rule.reason.lower()


def test_skill_match_all_rejects_partial_coverage():
    opportunity = make_opportunity(required_skills=["JavaScript", "Rust"], skill_match="all")
    result = evaluate_eligibility(make_student(), opportunity, today=TODAY)
    assert result.status == "NOT_ELIGIBLE"
    skill_rule = next(rule for rule in result.results if rule.rule == "Required skills")
    assert skill_rule.status == "FAILED"


def test_expired_deadline_is_not_eligible():
    opportunity = make_opportunity(deadline="2026-10-20")
    result = evaluate_eligibility(make_student(), opportunity, today=TODAY)
    assert result.status == "NOT_ELIGIBLE"
    deadline_rule = next(rule for rule in result.results if rule.rule == "Application deadline")
    assert deadline_rule.status == "FAILED"


def test_district_restriction_mismatch():
    result = evaluate_eligibility(make_student(district="Karachi"), make_opportunity(), today=TODAY)
    assert result.status == "NOT_ELIGIBLE"
    district_rule = next(rule for rule in result.results if rule.rule == "Eligible districts")
    assert district_rule.status == "FAILED"


def test_programme_list_is_an_or_condition():
    opportunity = make_opportunity(required_programmes=["Software Engineering", "Computer Science"])
    result = evaluate_eligibility(make_student(), opportunity, today=TODAY)
    programme_rule = next(rule for rule in result.results if rule.rule == "Required degree programme")
    assert programme_rule.status == "MATCHED"


def test_gender_restriction_needs_gender_information():
    opportunity = make_opportunity(gender="Female")
    result = evaluate_eligibility(make_student(gender=None), opportunity, today=TODAY)
    gender_rule = next(rule for rule in result.results if rule.rule == "Gender requirement")
    assert gender_rule.status == "MISSING_INFORMATION"
    assert "gender" in result.missing_information


def test_percentage_rule_accepts_cgpa_conversion():
    opportunity = make_opportunity(min_cgpa=None, min_percentage=60)
    result = evaluate_eligibility(make_student(cgpa=3.2), opportunity, today=TODAY)
    percentage_rule = next(rule for rule in result.results if rule.rule == "Minimum percentage")
    assert percentage_rule.status == "MATCHED"
    assert "converted from CGPA" in percentage_rule.reason


def test_manual_review_requirement_caps_outcome():
    opportunity = make_opportunity(
        other_requirements=[{"label": "Portfolio", "description": "Submit a portfolio of projects."}]
    )
    result = evaluate_eligibility(make_student(), opportunity, today=TODAY)
    assert result.status == "POTENTIALLY_ELIGIBLE"
    assert "Portfolio" in result.manual_review


def test_check_endpoint_returns_envelope_and_source(client):
    response = client.post(
        "/api/v1/eligibility/check",
        json={
            "student": {"educationLevel": "Bachelor", "cgpa": 3.6, "age": 22,
                        "district": "Quetta", "skills": ["JavaScript", "SQL"]},
            "opportunity": {
                "id": 7,
                "title": "Test Internship",
                "educationLevel": "Bachelor",
                "minCgpa": 3.0,
                "requiredSkills": ["JavaScript"],
                "sourceUrl": "https://example.edu.pk/test",
                "sourceCheckedOn": "2026-11-20",
                "verificationStatus": "verified",
            },
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["status"] == "ELIGIBLE"
    assert body["data"]["source_url"] == "https://example.edu.pk/test"


def test_batch_endpoint_counts_outcomes(client):
    response = client.post(
        "/api/v1/eligibility/batch",
        json={
            "student": {"educationLevel": "Bachelor", "cgpa": 3.2},
            "opportunities": [
                {"id": 1, "educationLevel": "Bachelor", "minCgpa": 3.0},
                {"id": 2, "educationLevel": "Master", "minCgpa": 3.0},
                {"id": 3, "educationLevel": "Bachelor", "minCgpa": 3.0, "unknownCriteria": ["max_age"]},
            ],
        },
    )
    assert response.status_code == 200
    data = response.json()["data"]
    assert len(data["results"]) == 3
    assert data["counts"]["ELIGIBLE"] == 1
    assert data["counts"]["NOT_ELIGIBLE"] == 1
    assert data["counts"]["POTENTIALLY_ELIGIBLE"] == 1
    assert "max_age" in data["student_summary"]


def test_check_requires_an_opportunity(client):
    response = client.post("/api/v1/eligibility/check", json={"student": {"cgpa": 3.0}})
    assert response.status_code == 422
    body = response.json()
    assert body["success"] is False
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert body["error"]["details"]


def test_service_key_is_enforced_when_configured(secured_client):
    payload = {"student": {"cgpa": 3.0}, "opportunity": {"id": 1, "minCgpa": 2.5}}
    denied = secured_client.post("/api/v1/eligibility/check", json=payload)
    assert denied.status_code == 401
    assert denied.json()["error"]["code"] == "SERVICE_KEY_REQUIRED"

    allowed = secured_client.post(
        "/api/v1/eligibility/check", json=payload, headers={"X-Service-Key": "test-service-key"}
    )
    assert allowed.status_code == 200

    health = secured_client.get("/health")
    assert health.status_code == 200

def test_semester_within_window_is_matched():
    opportunity = make_opportunity(semester_min=5, semester_max=8)
    result = evaluate_eligibility(make_student(current_semester=6), opportunity, today=TODAY)
    rule = next(item for item in result.results if item.rule == "Eligible semester")
    assert rule.status == "MATCHED"
    assert result.status == "ELIGIBLE"


def test_semester_outside_window_is_a_confirmed_failure():
    opportunity = make_opportunity(semester_min=5, semester_max=8)
    result = evaluate_eligibility(make_student(current_semester=4), opportunity, today=TODAY)
    rule = next(item for item in result.results if item.rule == "Eligible semester")
    assert rule.status == "FAILED"
    assert result.status == "NOT_ELIGIBLE"


def test_missing_semester_is_not_treated_as_met():
    opportunity = make_opportunity(semester_min=5, semester_max=8)
    result = evaluate_eligibility(make_student(current_semester=None), opportunity, today=TODAY)
    rule = next(item for item in result.results if item.rule == "Eligible semester")
    assert rule.status == "MISSING_INFORMATION"
    assert "current_semester" in result.missing_information
    assert result.status != "ELIGIBLE"
