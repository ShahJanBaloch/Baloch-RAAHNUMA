from __future__ import annotations

from datetime import date

from fastapi.testclient import TestClient

from app.config import Settings
from app.engines.checklist import generate_checklist
from app.errors import UpstreamError
from app.main import create_app
from tests.conftest import make_opportunity, make_student

TODAY = date(2026, 11, 28)

DOCUMENTS = [
    {"name": "Academic transcript", "mandatory": True},
    {"name": "CV", "mandatory": True},
    {
        "name": "Domicile certificate",
        "mandatory": True,
        "condition": "Required for candidates applying against the district quota",
    },
    {"name": "Recommendation letter", "mandatory": False},
]


def _opportunity(**overrides):
    if "required_documents" not in overrides:
        overrides["required_documents"] = DOCUMENTS
    return make_opportunity(**overrides)


def test_only_published_documents_are_listed():
    result = generate_checklist(_opportunity(), today=TODAY)
    required = [item.name for item in result.required_documents]
    optional = [item.name for item in result.optional_documents]
    assert required == ["Academic transcript", "CV", "Domicile certificate"]
    assert optional == ["Recommendation letter"]
    assert all(item.required for item in result.required_documents)
    assert all(not item.required for item in result.optional_documents)


def test_no_invented_mandatory_documents_when_none_are_published():
    result = generate_checklist(make_opportunity(), today=TODAY)
    assert result.required_documents == []
    assert result.optional_documents == []
    assert result.completion.status == "NO_PUBLISHED_REQUIREMENTS"
    assert any("has not published a document list" in note for note in result.notes)


def test_guidance_is_attached_and_duplicates_are_removed():
    result = generate_checklist(
        make_opportunity(
            required_documents=DOCUMENTS + [{"name": "academic TRANSCRIPT", "mandatory": True}]
        ),
        today=TODAY,
    )
    transcript = next(item for item in result.required_documents if "transcript" in item.name)
    assert transcript.guidance and "institution" in transcript.guidance
    names = [item.name.lower() for item in result.required_documents + result.optional_documents]
    assert names.count("academic transcript") == 1


def test_conditional_documents_are_noted():
    result = generate_checklist(_opportunity(), today=TODAY)
    assert any("district quota" in note for note in result.notes)


def test_completion_tracking():
    empty = generate_checklist(_opportunity(), today=TODAY)
    assert empty.completion.status == "NOT_STARTED"
    checked = generate_checklist(
        _opportunity(),
        completed_items=["Academic Transcript", "cv", "Domicile Certificate"],
        today=TODAY,
    )
    assert checked.completion.status == "COMPLETE"
    assert checked.completion.completed_required == 3
    assert checked.completion.total_required == 3
    assert checked.completion.percentage == 100.0
    partial = generate_checklist(
        _opportunity(), completed_items=["CV"], today=TODAY
    )
    assert partial.completion.status == "PARTIAL"
    assert partial.completion.percentage == 33.3


def test_optional_documents_do_not_count_towards_completion():
    result = generate_checklist(
        _opportunity(required_documents=[{"name": "Recommendation letter", "mandatory": False}]),
        completed_items=["Recommendation letter"],
        today=TODAY,
    )
    assert result.completion.status == "NO_PUBLISHED_REQUIREMENTS"


def test_expired_deadline_is_flagged_with_a_task():
    result = generate_checklist(_opportunity(deadline="2026-10-20"), today=TODAY)
    assert result.is_expired is True
    assert result.is_open is False
    assert any("deadline has passed" in task.task for task in result.tasks)


def test_open_deadline_and_days_remaining():
    result = generate_checklist(_opportunity(deadline="2026-12-08"), today=TODAY)
    assert result.is_expired is False
    assert result.is_open is True
    assert result.days_remaining == 10


def test_published_procedure_becomes_tasks():
    procedure = (
        "1. Create an account on the portal.\n"
        "2. Upload the required documents.\n"
        "3. Submit before the deadline."
    )
    result = generate_checklist(_opportunity(application_procedure=procedure), today=TODAY)
    published = [task for task in result.tasks if task.source == "published"]
    assert [task.task for task in published] == [
        "Create an account on the portal.",
        "Upload the required documents.",
        "Submit before the deadline.",
    ]


def test_cnic_rule_without_document_produces_a_note():
    result = generate_checklist(
        make_opportunity(requires_cnic=True, required_documents=[]), today=TODAY
    )
    assert any("CNIC" in note for note in result.notes)
    assert result.required_documents == []


def test_student_missing_domicile_is_flagged():
    result = generate_checklist(
        _opportunity(),
        student=make_student(domicile_district=None, domicile_province=None),
        today=TODAY,
    )
    assert any("does not include a domicile" in note for note in result.notes)


def test_generic_guidance_and_source_metadata_are_returned():
    result = generate_checklist(_opportunity(), today=TODAY)
    assert len(result.preparation_guidance) >= 3
    assert result.source_url == "https://example.edu.pk/internship"
    assert result.source_checked_on == "2026-11-20"
    assert any("verified" in note for note in result.notes)


def test_checklist_endpoint_returns_envelope(client):
    response = client.post(
        "/api/v1/checklist/generate",
        json={
            "opportunity": {
                "id": 44,
                "title": "Campus Scholarship",
                "requiredDocuments": [
                    {"name": "Academic transcript", "mandatory": True},
                    {"name": "CV", "mandatory": False},
                ],
                "deadline": "2030-01-31",
            },
            "completedItems": ["Academic transcript"],
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["completion"]["status"] == "COMPLETE"
    assert body["data"]["completion"]["percentage"] == 100.0


def test_persisting_without_a_student_token_fails_validation(client):
    response = client.post(
        "/api/v1/checklist/generate",
        json={
            "opportunity": {
                "id": 44,
                "requiredDocuments": [{"name": "CV", "mandatory": True}],
            },
            "persistApplicationId": 9,
        },
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_checklist_endpoint_requires_a_target(client):
    response = client.post("/api/v1/checklist/generate", json={})
    assert response.status_code == 422
    assert response.json()["success"] is False


class FakeBackend:
    def __init__(self, error: Exception | None = None) -> None:
        self.error = error
        self.calls: list[tuple] = []

    def save_checklist(self, application_id, items, token):
        self.calls.append((application_id, items, token))
        if self.error:
            raise self.error
        return {}


def _persistence_client(backend: FakeBackend) -> TestClient:
    app = create_app(Settings(environment="test", api_key=None))
    app.state.backend = backend
    return TestClient(app)


def test_persistence_forwards_the_student_token_and_items():
    backend = FakeBackend()
    client = _persistence_client(backend)
    response = client.post(
        "/api/v1/checklist/generate",
        headers={"Authorization": "Bearer student-token"},
        json={
            "opportunity": {
                "id": 44,
                "requiredDocuments": [
                    {"name": "Academic transcript", "mandatory": True},
                    {"name": "CV", "mandatory": False},
                ],
            },
            "completedItems": ["Academic transcript"],
            "persistApplicationId": 9,
        },
    )
    assert response.status_code == 200
    assert response.json()["data"]["persistence"] == {
        "requested": True,
        "saved": True,
        "application_id": 9,
        "error": None,
    }
    application_id, items, token = backend.calls[0]
    assert application_id == 9
    assert token == "student-token"
    assert items == [
        {"documentType": "Academic transcript", "required": True, "completed": True},
        {"documentType": "CV", "required": False, "completed": False},
    ]


def test_persistence_failure_keeps_the_generated_checklist():
    backend = FakeBackend(error=UpstreamError("The backend rejected the request.", "APPLICATION_NOT_FOUND"))
    client = _persistence_client(backend)
    response = client.post(
        "/api/v1/checklist/generate",
        headers={"Authorization": "Bearer student-token"},
        json={
            "opportunity": {
                "id": 44,
                "requiredDocuments": [{"name": "CV", "mandatory": True}],
            },
            "persistApplicationId": 404,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["data"]["required_documents"][0]["name"] == "CV"
    assert body["data"]["persistence"]["saved"] is False
    assert body["data"]["persistence"]["error"] == "The backend rejected the request."
    assert "could not be saved" in body["message"]