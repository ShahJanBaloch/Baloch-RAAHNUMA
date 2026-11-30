"""Response envelope helpers — identical shape to the Express API."""

from __future__ import annotations

from typing import Any


def ok(data: Any, message: str = "Operation successful.") -> dict[str, Any]:
    return {"success": True, "message": message, "data": data}


def error_payload(
    code: str,
    message: str,
    details: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    error: dict[str, Any] = {"code": code, "message": message}
    if details:
        error["details"] = details
    return {"success": False, "message": message, "error": error}