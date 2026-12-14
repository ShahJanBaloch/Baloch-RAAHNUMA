"""Service errors that map to the Raah-E-Youth Portal error envelope."""

from __future__ import annotations

from typing import Any


class ServiceError(Exception):
    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details or []


class ValidationFailure(ServiceError):
    def __init__(self, message: str, details: list[dict[str, Any]] | None = None) -> None:
        super().__init__(422, "VALIDATION_ERROR", message, details)


class NotFoundError(ServiceError):
    def __init__(self, message: str, code: str = "NOT_FOUND") -> None:
        super().__init__(404, code, message)


class UpstreamError(ServiceError):
    def __init__(
        self,
        message: str,
        code: str = "UPSTREAM_UNAVAILABLE",
        details: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(503, code, message, details)