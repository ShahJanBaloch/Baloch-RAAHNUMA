"""Shared API dependencies."""

from __future__ import annotations

from fastapi import Header, Request

from app.errors import ServiceError
from app.repositories.backend import BackendClient


def require_service_key(
    request: Request,
    x_service_key: str | None = Header(default=None, alias="X-Service-Key"),
) -> None:
    """Optional shared-secret gate. Health checks stay open inside the network."""
    expected = request.app.state.settings.api_key
    if expected and x_service_key != expected:
        raise ServiceError(
            401,
            "SERVICE_KEY_REQUIRED",
            "A valid X-Service-Key header is required.",
        )


def get_backend(request: Request) -> BackendClient:
    client = getattr(request.app.state, "backend", None)
    if client is None:
        client = BackendClient(request.app.state.settings)
        request.app.state.backend = client
    return client