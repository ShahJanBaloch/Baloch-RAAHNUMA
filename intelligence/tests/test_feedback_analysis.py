from __future__ import annotations

from app.engines.feedback_analysis import (
    MIN_SAMPLE,
    analysis_backend_available,
    analyze_feedback,
)
from app.schemas import FeedbackEntry


def make_entry(**overrides) -> FeedbackEntry:
    payload = {
        "overall_rating": 4,
        "most_useful_feature": "Eligibility checker",
        "main_difficulty": "",
        "suggestions": "",
        "created_at": "2026-11-20",
    }
    payload.update(overrides)
    return FeedbackEntry.model_validate(payload)


def test_no_feedback_is_reported_honestly():
    result = analyze_feedback([])
    assert result.sample_size == 0
    assert result.reliability == "insufficient_sample"
    assert result.average_satisfaction is None
    assert result.suggestion_themes == []
    assert "No feedback" in result.summary


def test_small_sample_returns_frequencies_instead_of_themes():
    entries = [
        make_entry(overall_rating=5, suggestions="Add district filters"),
        make_entry(overall_rating=3, suggestions="Add district filters please"),
        make_entry(overall_rating=4, suggestions="Improve checklist guidance"),
    ]
    result = analyze_feedback(entries)
    assert result.sample_size == 3 < MIN_SAMPLE
    assert result.reliability == "insufficient_sample"
    assert result.suggestion_themes == []
    assert result.original_suggestions == [
        "Add district filters",
        "Add district filters please",
        "Improve checklist guidance",
    ]
    terms = {item.text for item in result.frequent_terms}
    assert "district filters" in terms
    assert any("filter" in item.text for item in result.frequent_terms)


def test_identifiers_are_stripped_before_analysis():
    entries = [
        make_entry(suggestions="Contact me at student.name@example.com for details"),
        make_entry(main_difficulty="Call +92 300 1234567 if anything is missing"),
    ]
    result = analyze_feedback(entries)
    combined = " ".join(result.original_suggestions + result.original_difficulties)
    combined += " ".join(item.text for item in result.frequent_terms)
    assert "@" not in combined
    assert "student.name" not in combined
    assert "1234567" not in combined
    assert "Contact me at" in result.original_suggestions[0]


def test_satisfaction_average_distribution_and_monthly_trend():
    entries = [
        make_entry(overall_rating=5, created_at="2026-10-02"),
        make_entry(overall_rating=3, created_at="2026-10-20"),
        make_entry(overall_rating=4, created_at="2026-11-05"),
    ]
    result = analyze_feedback(entries)
    assert result.average_satisfaction == 4.0
    assert result.satisfaction_distribution == {"1": 0, "2": 0, "3": 1, "4": 1, "5": 1}
    assert [point.month for point in result.satisfaction_trend] == ["2026-10", "2026-11"]
    assert result.satisfaction_trend[0].average == 4.0
    assert result.satisfaction_trend[0].count == 2


def test_every_result_carries_the_significance_disclaimer():
    for entries in ([], [make_entry()], [make_entry() for _ in range(MIN_SAMPLE)]):
        result = analyze_feedback(entries)
        assert "not a statistically significant" in result.disclaimer
        assert "must not be generalised" in result.disclaimer


def test_sample_at_threshold_is_labelled_descriptive_only():
    entries = [
        make_entry(suggestions=f"Add filter option {index}") for index in range(MIN_SAMPLE)
    ]
    result = analyze_feedback(entries)
    assert result.sample_size == MIN_SAMPLE
    assert result.reliability == "descriptive_only"
    assert result.original_suggestions
    assert result.frequent_terms
    if analysis_backend_available():  # pragma: no cover - depends on the host
        assert result.suggestion_themes
        assert all(theme.count >= 1 and theme.keywords for theme in result.suggestion_themes)
    else:  # pragma: no cover - depends on the host
        assert result.suggestion_themes == []
        assert "unavailable on this server" in result.summary


def test_api_endpoint_wraps_the_analysis(client):
    response = client.post(
        "/api/v1/feedback/analyze",
        json={
            "feedback": [
                {"overallRating": 4, "suggestions": "Add district filters"},
                {"overallRating": 2, "mainDifficulty": "Hard to find deadlines"},
            ]
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["sample_size"] == 2
    assert body["data"]["reliability"] == "insufficient_sample"
    assert body["data"]["original_suggestions"] == ["Add district filters"]
