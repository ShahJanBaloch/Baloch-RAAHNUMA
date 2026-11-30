"""HTTP client for the Express backend (read-only reads + checklist saving)."""

from __future__ import annotations

import time
from typing import Any

import httpx

from app.config import Settings
from app.errors import NotFoundError, UpstreamError
from app.schemas import OpportunityRules


def opportunity_from_api(payload: dict[str, Any]) -> OpportunityRules:
    eligibility = payload.get("eligibility") or {}
    documents = payload.get("documents")
    if documents:
        document_rules = [
            {"name": item.get("name", ""), "mandatory": bool(item.get("mandatory", True))}
            for item in documents
            if item.get("name")
        ]
    else:
        document_rules = [
            {"name": name, "mandatory": True} for name in payload.get("requiredDocuments") or []
        ] + [
            {"name": name, "mandatory": False} for name in payload.get("optionalDocuments") or []
        ]

    return OpportunityRules.model_validate(
        {
            "id": payload.get("id"),
            "title": payload.get("title"),
            "organization": payload.get("organization"),
            "category": payload.get("category"),
            "description": payload.get("description"),
            "location": payload.get("location"),
            "district": payload.get("district"),
            "geographic_scope": payload.get("geographicScope"),
            "education_level": payload.get("educationLevel"),
            "min_cgpa": eligibility.get("minCgpa"),
            "min_percentage": eligibility.get("minPercentage"),
            "min_age": eligibility.get("minAge"),
            "max_age": eligibility.get("maxAge"),
            "gender": eligibility.get("gender") or "Any",
            "eligible_districts": eligibility.get("eligibleDistricts") or [],
            "eligible_provinces": eligibility.get("eligibleProvinces") or [],
            "required_programmes": eligibility.get("requiredProgrammes") or [],
            "required_skills": payload.get("requiredSkills") or [],
            "skill_match": eligibility.get("skillMatch") or "all",
            "required_nationalities": eligibility.get("requiredNationalities") or [],
            "requires_cnic": eligibility.get("requiresCnic") or False,
            "requires_domicile": eligibility.get("requiresDomicile") or False,
            "other_requirements": eligibility.get("otherRequirements") or [],
            "unknown_criteria": eligibility.get("unknownCriteria") or [],
            "not_applicable": eligibility.get("notApplicable") or [],
            "required_documents": document_rules,
            "application_procedure": payload.get("applicationProcedure"),
            "application_url": payload.get("applicationUrl"),
            "source_url": payload.get("sourceUrl"),
            "source_checked_on": payload.get("sourceCheckedOn"),
            "verification_status": payload.get("verificationStatus"),
            "is_demo": payload.get("isDemo"),
            "deadline": payload.get("deadline"),
            "opens_at": payload.get("opensAt"),
            "tags": payload.get("tags") or [],
        }
    )


class BackendClient:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        # The backend is always a local/private service. trust_env=False keeps
        # system proxy settings (and malformed NO_PROXY entries such as "[::1]")
        # from breaking client construction or routing internal calls.
        self._client = httpx.Client(timeout=settings.upstream_timeout, trust_env=False)
        self._token: str | None = None
        self._token_expires_at = 0.0

    @property
    def configured(self) -> bool:
        return self.settings.backend_configured

    def _require_config(self) -> None:
        if not self.configured:
            raise UpstreamError(
                "The intelligence service has no backend service credentials configured. "
                "Set RAAHNUMA_SERVICE_EMAIL and RAAHNUMA_SERVICE_PASSWORD.",
                "BACKEND_NOT_CONFIGURED",
            )

    def _unwrap(self, response: httpx.Response) -> Any:
        try:
            payload = response.json()
        except ValueError as exc:  # pragma: no cover - defensive
            raise UpstreamError(
                "The backend returned a non-JSON response.", "BACKEND_INVALID_RESPONSE"
            ) from exc

        if response.status_code >= 400 or payload.get("success") is False:
            error = payload.get("error") or {}
            code = error.get("code") or "BACKEND_ERROR"
            message = error.get("message") or "The backend rejected the request."
            if response.status_code == 404:
                raise NotFoundError(message, code)
            raise UpstreamError(message, code)
        return payload.get("data")

    def _service_token(self) -> str:
        self._require_config()
        if self._token and time.time() < self._token_expires_at:
            return self._token
        try:
            response = self._client.post(
                f"{self.settings.backend_api_url}/auth/login",
                json={
                    "email": self.settings.service_email,
                    "password": self.settings.service_password,
                },
            )
        except httpx.HTTPError as exc:
            raise UpstreamError(
                "The Express backend is unreachable.", "BACKEND_UNAVAILABLE"
            ) from exc
        data = self._unwrap(response)
        token = (data or {}).get("token")
        if not token:
            raise UpstreamError("The backend login did not return a token.", "BACKEND_LOGIN_FAILED")
        self._token = token
        self._token_expires_at = time.time() + 6 * 24 * 3600
        return token

    def _request(self, method: str, path: str, *, token: str | None = None, **kwargs):
        try:
            return self._client.request(
                method,
                f"{self.settings.backend_api_url}{path}",
                headers={"Authorization": f"Bearer {token or self._service_token()}"},
                **kwargs,
            )
        except httpx.HTTPError as exc:
            raise UpstreamError("The Express backend is unreachable.", "BACKEND_UNAVAILABLE") from exc

    def get_opportunity(self, opportunity_id: int) -> OpportunityRules:
        response = self._request("GET", f"/opportunities/{opportunity_id}")
        return opportunity_from_api(self._unwrap(response))

    def published_opportunities(self, page_size: int = 100) -> list[OpportunityRules]:
        items: list[OpportunityRules] = []
        page = 1
        while page <= 20:
            response = self._request(
                "GET",
                "/opportunities",
                params={"status": "published", "limit": page_size, "page": page, "sort": "newest"},
            )
            batch = self._unwrap(response) or []
            items.extend(opportunity_from_api(item) for item in batch)
            total = int(response.headers.get("X-Total-Count", len(batch)))
            if not batch or page * page_size >= total:
                break
            page += 1
        return items

    def save_checklist(self, application_id: int, items: list[dict[str, Any]], student_token: str) -> dict:
        response = self._request(
            "POST",
            f"/student/applications/{application_id}/checklist",
            token=student_token,
            json={"items": items},
        )
        return self._unwrap(response) or {}