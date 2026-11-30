"""Checklist endpoint, including optional persistence through Express."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, Request

from app.api.deps import get_backend, require_service_key
from app.engines.checklist import generate_checklist
from app.errors import ServiceError, ValidationFailure
from app.normalize import normalize
from app.schemas import (
    ChecklistEnvelope,
    ChecklistRequest,
    PersistenceResult,
)

router = APIRouter(
    prefix="/api/v1/checklist",
    tags=["checklist"],
    dependencies=[Depends(require_service_key)],
)


def _bearer(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise ValidationFailure(
            "Saving a checklist requires the student's Bearer token.",
            [{"field": "authorization", "message": "Send the student's Authorization header."}],
        )
    return authorization.split(" ", 1)[1].strip()


@router.post(
    "/generate",
    response_model=ChecklistEnvelope,
    summary="Generate an application checklist from published requirements",
)
def generate(
    payload: ChecklistRequest,
    request: Request,
    authorization: str | None = Header(default=None),
) -> ChecklistEnvelope:
    opportunity = payload.opportunity
    if opportunity is None:
        opportunity = get_backend(request).get_opportunity(payload.opportunity_id)

    result = generate_checklist(
        opportunity,
        student=payload.student,
        completed_items=payload.completed_items,
    )

    if payload.persist_application_id:
        token = _bearer(authorization)
        completed = {normalize(item) for item in payload.completed_items}
        items = [
            {
                "documentType": document.name,
                "required": document.required,
                "completed": normalize(document.name) in completed,
            }
            for document in result.required_documents + result.optional_documents
        ]
        if not items:
            result.persistence = PersistenceResult(
                requested=True,
                saved=False,
                application_id=payload.persist_application_id,
                error="The provider has not published any documents to save.",
            )
        else:
            try:
                get_backend(request).save_checklist(payload.persist_application_id, items, token)
                result.persistence = PersistenceResult(
                    requested=True,
                    saved=True,
                    application_id=payload.persist_application_id,
                )
            except ServiceError as exc:
                result.persistence = PersistenceResult(
                    requested=True,
                    saved=False,
                    application_id=payload.persist_application_id,
                    error=exc.message,
                )

    message = "Checklist generated."
    if result.persistence and not result.persistence.saved:
        message = "Checklist generated, but it could not be saved to the application."
    return ChecklistEnvelope(message=message, data=result)