from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.schemas import OpportunityRules, StudentProfile


@pytest.fixture
def client() -> TestClient:
    app = create_app(
        Settings(
            environment="test",
            api_key=None,
            service_email=None,
            service_password=None,
        )
    )
    return TestClient(app)


@pytest.fixture
def secured_client() -> TestClient:
    app = create_app(
        Settings(
            environment="test",
            api_key="test-service-key",
            service_email=None,
            service_password=None,
        )
    )
    return TestClient(app)


def make_student(**overrides) -> StudentProfile:
    payload = {
        "education_level": "Bachelor",
        "degree_programme": "BS Computer Science",
        "field_of_study": "Computer Science",
        "current_semester": 6,
        "cgpa": 3.5,
        "district": "Quetta",
        "province": "Balochistan",
        "age": 22,
        "skills": ["JavaScript", "SQL", "Python"],
        "interests": ["software development", "web development"],
        "nationality": "Pakistani",
        "has_cnic": True,
        "domicile_district": "Quetta",
        "domicile_province": "Balochistan",
    }
    payload.update(overrides)
    return StudentProfile.model_validate(payload)


def make_opportunity(**overrides) -> OpportunityRules:
    payload = {
        "id": 101,
        "title": "Software Engineering Internship",
        "organization": "Example Tech",
        "category": "Internship",
        "description": "Paid software engineering internship building web applications with JavaScript, React and SQL.",
        "location": "Quetta",
        "district": "Quetta",
        "geographic_scope": "Balochistan",
        "education_level": "Bachelor",
        "min_cgpa": 3.0,
        "max_age": 28,
        "eligible_districts": ["Quetta", "Gwadar"],
        "required_skills": ["JavaScript", "SQL"],
        "skill_match": "all",
        "source_url": "https://example.edu.pk/internship",
        "source_checked_on": "2026-11-20",
        "verification_status": "verified",
        "is_demo": False,
        "deadline": "2030-12-31",
        "tags": ["Paid", "Tech"],
    }
    payload.update(overrides)
    return OpportunityRules.model_validate(payload)