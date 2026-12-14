"""Environment-driven configuration for the intelligence service."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from functools import lru_cache


def _csv(value: str | None, default: tuple[str, ...]) -> tuple[str, ...]:
    if not value:
        return default
    items = tuple(item.strip() for item in value.split(",") if item.strip())
    return items or default


def _optional(value: str | None) -> str | None:
    value = (value or "").strip()
    return value or None


@dataclass(frozen=True)
class Settings:
    app_name: str = "Raah-E-Youth Portal Intelligence Service"
    environment: str = "development"
    host: str = "127.0.0.1"
    port: int = 8001
    cors_origins: tuple[str, ...] = (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5101",
        "http://localhost:3000",
    )
    api_key: str | None = None
    backend_api_url: str = "http://localhost:5000/api"
    service_email: str | None = None
    service_password: str | None = None
    upstream_timeout: float = 10.0

    def __post_init__(self) -> None:
        # A wildcard would silently expose the internal service to any origin.
        if any(origin.strip() == "*" for origin in self.cors_origins):
            raise ValueError("INTELLIGENCE_CORS_ORIGINS must list explicit origins; '*' is not allowed.")
        # Production deployments must authenticate every module route.
        if self.environment == "production" and not self.api_key:
            raise ValueError("INTELLIGENCE_API_KEY is required when INTELLIGENCE_ENV=production.")

    @property
    def backend_configured(self) -> bool:
        return bool(self.service_email and self.service_password)

    @property
    def cors_allowed(self) -> list[str]:
        # Never fall back to "*": the service is internal and must only be
        # reachable from the configured application origins.
        return list(self.cors_origins)


@lru_cache
def get_settings() -> Settings:
    return Settings(
        app_name=os.environ.get("INTELLIGENCE_APP_NAME", "Raah-E-Youth Portal Intelligence Service"),
        environment=os.environ.get("INTELLIGENCE_ENV", "development"),
        host=os.environ.get("INTELLIGENCE_HOST", "127.0.0.1"),
        port=int(os.environ.get("INTELLIGENCE_PORT", "8001")),
        cors_origins=_csv(
            os.environ.get("INTELLIGENCE_CORS_ORIGINS"),
            (
                "http://localhost:5173",
                "http://127.0.0.1:5173",
                "http://localhost:5101",
                "http://localhost:3000",
            ),
        ),
        api_key=_optional(os.environ.get("INTELLIGENCE_API_KEY")),
        backend_api_url=os.environ.get("RAAHNUMA_BACKEND_URL", "http://localhost:5000/api").rstrip("/"),
        service_email=_optional(os.environ.get("RAAHNUMA_SERVICE_EMAIL")),
        service_password=_optional(os.environ.get("RAAHNUMA_SERVICE_PASSWORD")),
        upstream_timeout=float(os.environ.get("INTELLIGENCE_UPSTREAM_TIMEOUT", "10")),
    )