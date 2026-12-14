"""Application checklist generation.

The generator only turns the provider's published document list into required
and optional items. It never adds a "mandatory" document that the provider did
not ask for; guidance and generic tasks are clearly separated from published
requirements.
"""

from __future__ import annotations

import re
from datetime import date

from app.normalize import normalize
from app.schemas import (
    ChecklistResult,
    CompletionStatus,
    DocumentItem,
    OpportunityRules,
    StudentProfile,
    TaskItem,
)

_DOCUMENT_GUIDANCE: list[tuple[tuple[str, ...], str]] = [
    (
        ("transcript", "academic record", "marksheet", "result card"),
        "Request an official or attested transcript from your institution; check whether the provider wants a sealed copy.",
    ),
    (
        ("degree", "enrollment", "enrolment", "bonafide", "student certificate"),
        "Keep your degree certificate or a current enrolment/bonafide certificate ready; an attested copy is often required.",
    ),
    (
        ("domicile",),
        "A domicile certificate is issued by the district administration; apply early because processing can take days.",
    ),
    (
        ("cnic", "identity card", "identity", "passport"),
        "Scan both sides of the CNIC (or the passport data page) as a single clear PDF.",
    ),
    (
        ("cv", "resume", "curriculum vitae"),
        "Use a one- to two-page CV that lists education, skills and any relevant experience; match the provider's requested format.",
    ),
    (
        ("recommendation", "reference letter", "letter of recommendation"),
        "Ask a teacher or supervisor at least two weeks ahead and share the opportunity details so the letter is specific.",
    ),
    (
        ("personal statement", "statement of purpose", "motivation letter", "essay"),
        "Address the provider's prompts directly and keep to the stated word limit; do not reuse a generic statement.",
    ),
    (
        ("income", "salary", "bank statement", "affidavit", "financial"),
        "Obtain the income or financial proof from the issuing authority named by the provider.",
    ),
    (
        ("medical", "fitness", "health"),
        "Use a government or provider-approved medical facility and check the validity period.",
    ),
]

_GENERIC_GUIDANCE = [
    "Scan documents as clear PDFs and keep every file below the portal's upload limit.",
    "Submit well before the deadline; application portals are often slow in the final days.",
    "Use only the official application link and never pay an agent to submit on your behalf.",
    "The provider's official page is the final authority; re-check it before paying any fee.",
]

_DEADLINE_PATTERNS = re.compile(r"^\s*(?:\d+[.)]|[-*•])\s*")


def _guidance_for(name: str) -> str | None:
    key = normalize(name)
    for keywords, guidance in _DOCUMENT_GUIDANCE:
        if any(keyword in key for keyword in keywords):
            return guidance
    return None


def _tasks_from_procedure(procedure: str | None) -> list[str]:
    if not procedure:
        return []
    lines = [line.strip() for line in procedure.splitlines() if line.strip()]
    steps: list[str] = []
    if len(lines) > 1:
        steps = [_DEADLINE_PATTERNS.sub("", line).strip() for line in lines]
    else:
        parts = re.split(r"(?<=[.!?])\s+", lines[0])
        steps = [part.strip() for part in parts if len(part.strip()) > 15]
    cleaned = [step for step in steps if step]
    return cleaned[:10]


def _completion(required: list[DocumentItem], completed_items: list[str]) -> CompletionStatus:
    if not required:
        return CompletionStatus(
            status="NO_PUBLISHED_REQUIREMENTS",
            completed_required=0,
            total_required=0,
            percentage=None,
            completed_items=[],
        )

    completed_keys = {normalize(item) for item in completed_items}
    done = [item.name for item in required if normalize(item.name) in completed_keys]
    percentage = round(len(done) / len(required) * 100, 1)
    if len(done) == len(required):
        status = "COMPLETE"
    elif done:
        status = "PARTIAL"
    else:
        status = "NOT_STARTED"
    return CompletionStatus(
        status=status,
        completed_required=len(done),
        total_required=len(required),
        percentage=percentage,
        completed_items=done,
    )


def generate_checklist(
    opportunity: OpportunityRules,
    *,
    student: StudentProfile | None = None,
    completed_items: list[str] | None = None,
    today: date | None = None,
) -> ChecklistResult:
    evaluated_on = today or date.today()
    notes: list[str] = []

    required: list[DocumentItem] = []
    optional: list[DocumentItem] = []
    seen: set[str] = set()

    for document in opportunity.required_documents:
        key = normalize(document.name)
        if key in seen:
            continue
        seen.add(key)
        item = DocumentItem(
            name=document.name,
            required=document.mandatory,
            condition=document.condition,
            guidance=_guidance_for(document.name),
        )
        (required if document.mandatory else optional).append(item)
        if document.condition:
            notes.append(f'"{document.name}" applies only when: {document.condition}.')

    if not opportunity.required_documents:
        notes.append(
            "The provider has not published a document list. No documents are marked mandatory by Raah-E-Youth Portal; "
            "confirm the requirements on the official source."
        )

    if opportunity.requires_cnic and not any("cnic" in normalize(item.name) for item in required + optional):
        notes.append(
            "Eligibility rules mention a CNIC, but the provider did not list it as an application document. "
            "Confirm whether a copy must be uploaded."
        )
    if opportunity.requires_domicile and not any("domicile" in normalize(item.name) for item in required + optional):
        notes.append(
            "Eligibility rules mention a domicile, but the provider did not list it as an application document. "
            "Confirm whether a certificate must be uploaded."
        )

    if student is not None:
        if any("domicile" in normalize(item.name) for item in required) and not (
            student.domicile_district or student.domicile_province
        ):
            notes.append("Your profile does not include a domicile; arrange the certificate early.")
        if any("cnic" in normalize(item.name) for item in required) and student.has_cnic is False:
            notes.append("Your profile indicates that no CNIC is available; this document is required.")

    tasks: list[TaskItem] = []
    for step in _tasks_from_procedure(opportunity.application_procedure):
        tasks.append(TaskItem(order=len(tasks) + 1, task=step, source="published"))

    if not tasks:
        tasks.append(
            TaskItem(
                order=len(tasks) + 1,
                task="Open the official application page and follow the provider's instructions.",
                source="general",
            )
        )

    if required:
        tasks.append(
            TaskItem(
                order=len(tasks) + 1,
                task="Prepare the required documents listed above.",
                source="general",
            )
        )
    if opportunity.deadline:
        if opportunity.deadline < evaluated_on:
            tasks.append(
                TaskItem(
                    order=len(tasks) + 1,
                    task="The published deadline has passed; check whether a new intake has opened.",
                    source="general",
                )
            )
        else:
            tasks.append(
                TaskItem(
                    order=len(tasks) + 1,
                    task=f"Submit the application before {opportunity.deadline.isoformat()}.",
                    source="general",
                )
            )

    guidance = list(_GENERIC_GUIDANCE)
    if opportunity.verification_status == "verified" and opportunity.source_checked_on:
        notes.append(
            f"Listing verified against the official source on {opportunity.source_checked_on.isoformat()}."
        )
    elif opportunity.verification_status:
        notes.append(
            "This listing is not fully verified; confirm the document list on the official source before applying."
        )

    deadline = opportunity.deadline
    days_remaining = (deadline - evaluated_on).days if deadline else None
    is_expired = bool(deadline and deadline < evaluated_on)
    is_open = (opportunity.opens_at is None or opportunity.opens_at <= evaluated_on) and not is_expired

    return ChecklistResult(
        opportunity_id=opportunity.id,
        opportunity_title=opportunity.title,
        deadline=deadline.isoformat() if deadline else None,
        opens_at=opportunity.opens_at.isoformat() if opportunity.opens_at else None,
        days_remaining=days_remaining,
        is_expired=is_expired,
        is_open=is_open,
        required_documents=required,
        optional_documents=optional,
        tasks=tasks,
        preparation_guidance=guidance,
        completion=_completion(required, completed_items or []),
        source_url=opportunity.source_url,
        source_checked_on=opportunity.source_checked_on.isoformat() if opportunity.source_checked_on else None,
        verification_status=opportunity.verification_status,
        is_demo=opportunity.is_demo,
        notes=notes,
    )