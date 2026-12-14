from __future__ import annotations

import pytest


def test_health_is_open_and_wrapped_in_the_envelope(client):
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["status"] == "ok"
    assert body["data"]["service"] == "raahnumah-intelligence"


def test_health_stays_open_when_a_service_key_is_configured(secured_client):
    assert secured_client.get("/health").status_code == 200
    assert secured_client.get("/").status_code == 200


def test_all_module_routes_are_registered(client):
    paths = {
        "/api/v1/eligibility/check",
        "/api/v1/eligibility/batch",
        "/api/v1/matching/recommend",
        "/api/v1/checklist/generate",
        "/api/v1/skills/analyze",
        "/api/v1/feedback/analyze",
        "/health",
    }
    schema = client.get("/openapi.json").json()
    assert paths <= set(schema["paths"])
    assert schema["info"]["title"] == "Raah-E-Youth Portal Intelligence Service"
    assert client.get("/docs").status_code == 200


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/eligibility/check",
        "/api/v1/eligibility/batch",
        "/api/v1/matching/recommend",
        "/api/v1/checklist/generate",
        "/api/v1/skills/analyze",
        "/api/v1/feedback/analyze",
    ],
)
def test_service_key_gates_every_module_route(secured_client, path):
    response = secured_client.post(path, json={})
    assert response.status_code == 401
    body = response.json()
    assert body["success"] is False
    assert body["error"]["code"] == "SERVICE_KEY_REQUIRED"


def test_service_key_mismatch_is_rejected(secured_client):
    response = secured_client.post(
        "/api/v1/skills/analyze",
        json={"requiredSkills": ["Python"]},
        headers={"X-Service-Key": "wrong-key"},
    )
    assert response.status_code == 401


def test_unknown_route_uses_the_error_envelope(client):
    response = client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert body["success"] is False
    assert body["error"]["code"] == "ROUTE_NOT_FOUND"


def test_validation_errors_name_the_field(client):
    response = client.post(
        "/api/v1/skills/analyze", json={"requiredSkills": ["Python"], "studentSkills": "nope"}
    )
    assert response.status_code == 422
    details = response.json()["error"]["details"]
    assert any("student" in item["field"].lower() for item in details)


def test_cors_allows_configured_origin(client):
    response = client.post(
        "/api/v1/skills/analyze",
        json={"requiredSkills": ["Python"]},
        headers={"Origin": "http://localhost:5173"},
    )
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_cors_never_falls_back_to_a_wildcard(client):
    response = client.post(
        "/api/v1/skills/analyze",
        json={"requiredSkills": ["Python"]},
        headers={"Origin": "http://evil.example"},
    )
    assert response.headers.get("access-control-allow-origin") in (None, "")


def test_root_endpoint_points_at_docs(client):
    body = client.get("/").json()
    assert body["success"] is True
    assert body["data"]["docs"] == "/docs"


def test_cors_configuration_rejects_a_wildcard():
    from app.config import Settings

    with pytest.raises(ValueError, match="explicit origins"):
        Settings(cors_origins=("*",))
    with pytest.raises(ValueError, match="explicit origins"):
        Settings(cors_origins=("http://localhost:5173", "*"))


def test_production_requires_a_service_key():
    from app.config import Settings

    with pytest.raises(ValueError, match="INTELLIGENCE_API_KEY"):
        Settings(environment="production", api_key=None)
    settings = Settings(environment="production", api_key="production-key")
    assert settings.api_key == "production-key"