from __future__ import annotations

from app.engines.skill_gap import analyze_skill_gap


def test_example_web_development_gap():
    result = analyze_skill_gap(
        ["HTML", "CSS", "JavaScript", "Python"],
        ["JavaScript", "React", "Node.js", "SQL", "Git"],
        preferred_career_field="Web Development",
        opportunity_title="Frontend Internship",
    )
    assert result.matched_skills == ["JavaScript"]
    assert result.missing_skills == ["React", "Node.js", "SQL", "Git"]
    assert result.coverage_percentage == 20.0
    assert "1 of 5" in result.coverage_note

    recommended = {item.display_name for item in result.recommendations}
    assert {"React", "Node.js", "SQL", "Git"} <= recommended
    assert len(result.recommendations) <= 10
    for item in result.recommendations:
        assert item.resources, f"{item.skill} should have a curated resource"
        assert item.reason.endswith(".")


def test_coverage_is_not_presented_as_a_probability():
    result = analyze_skill_gap(["Python"], ["Python"])
    assert result.coverage_percentage == 100.0
    assert "not a probability" in result.disclaimer


def test_aliases_are_matched_case_insensitively():
    result = analyze_skill_gap(["js", "NODE"], ["JavaScript", "Node.js"])
    assert result.matched_skills == ["JavaScript", "Node.js"]
    assert result.missing_skills == []
    assert result.recommendations == []


def test_no_student_skills_gives_zero_coverage():
    result = analyze_skill_gap([], ["JavaScript", "SQL"])
    assert result.matched_skills == []
    assert result.missing_skills == ["JavaScript", "SQL"]
    assert result.coverage_percentage == 0.0


def test_unknown_skill_gets_a_generic_recommendation():
    result = analyze_skill_gap(["Python"], ["Underwater Basket Weaving"])
    recommendation = result.recommendations[0]
    assert recommendation.display_name == "Underwater Basket Weaving"
    assert recommendation.resources == []
    assert "No curated learning path" in recommendation.reason


def test_prerequisite_is_recommended_before_a_missing_tool():
    result = analyze_skill_gap(["CSS"], ["React"])
    recommendations = {item.display_name: item for item in result.recommendations}
    assert "React" in recommendations
    assert "JavaScript" in recommendations
    assert recommendations["React"].prerequisites == ["JavaScript"]
    assert recommendations["JavaScript"].reason.startswith("Prerequisite for React")


def test_priorities_reflect_field_and_position():
    result = analyze_skill_gap(
        ["HTML"],
        ["JavaScript", "React", "Docker"],
        preferred_career_field="Web Development",
    )
    priorities = {item.display_name: item.priority for item in result.recommendations}
    assert priorities["JavaScript"] == "High"
    assert priorities["React"] == "High"
    assert priorities["Docker"] in {"Medium", "Low"}


def test_core_skills_rank_at_least_medium():
    result = analyze_skill_gap(
        ["HTML", "CSS", "JavaScript", "Python"],
        ["JavaScript", "React", "Node.js", "SQL", "Git"],
        preferred_career_field="Web Development",
    )
    priorities = {item.display_name: item.priority for item in result.recommendations}
    assert priorities["SQL"] == "Medium"
    assert priorities["Git"] == "Medium"


def test_uncatalogued_skill_is_low_priority():
    result = analyze_skill_gap(["Python"], ["Early", "Requirements", "Underwater Basket Weaving"])
    priorities = {item.display_name: item.priority for item in result.recommendations}
    assert priorities["Underwater Basket Weaving"] == "Low"


def test_skill_analysis_endpoint_returns_envelope(client):
    response = client.post(
        "/api/v1/skills/analyze",
        json={
            "studentSkills": ["HTML", "CSS", "JavaScript", "Python"],
            "requiredSkills": ["JavaScript", "React", "Node.js", "SQL", "Git"],
            "preferredCareerField": "Web Development",
            "opportunityTitle": "Frontend Internship",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["coverage_percentage"] == 20.0
    assert "Skill coverage is 20.0%" in body["message"]


def test_skill_analysis_requires_required_skills(client):
    response = client.post("/api/v1/skills/analyze", json={"studentSkills": ["Python"]})
    assert response.status_code == 422
    body = response.json()
    assert body["success"] is False
    assert body["error"]["code"] == "VALIDATION_ERROR"