"""Explainable eligibility evaluation.

Design rules:
* A missing student value never counts as a match. It produces
  MISSING_INFORMATION and caps the outcome at POTENTIALLY_ELIGIBLE.
* A criterion the provider does not publish is unknown, not failed. It is
  reported for manual review and never treated as a failure.
* Criteria the provider explicitly marks as not applicable are skipped.
* Each rule carries its own human-readable reason; the final outcome is a
  deterministic function of the rule statuses.
"""

from __future__ import annotations

from datetime import date, datetime, timezone

from app import catalog
from app.normalize import (
    EDUCATION_RANK,
    is_wildcard_scope,
    join_list,
    normalize,
    text_matches,
)
from app.schemas import EligibilityResult, RuleResult, StudentProfile, OpportunityRules

DISCLAIMER = (
    "This assessment compares your profile with the published criteria only. "
    "It is not a guarantee of selection; the opportunity provider makes the final decision."
)

_MISSING_REASON = "The provider does not publish this criterion. Confirm it on the official source."
_UNKNOWN_MANUAL_REASON = "The provider does not publish this criterion; confirm it before applying."

_FIELD_ALIASES = {
    "education": "education_level",
    "education_level": "education_level",
    "cgpa": "min_cgpa",
    "min_cgpa": "min_cgpa",
    "percentage": "min_percentage",
    "min_percentage": "min_percentage",
    "age": "age",
    "min_age": "age",
    "max_age": "age",
    "gender": "gender",
    "district": "districts",
    "districts": "districts",
    "eligible_districts": "districts",
    "province": "provinces",
    "provinces": "provinces",
    "eligible_provinces": "provinces",
    "programme": "programmes",
    "programmes": "programmes",
    "required_programmes": "programmes",
    "skills": "skills",
    "required_skills": "skills",
    "nationality": "nationality",
    "required_nationalities": "nationality",
    "cnic": "cnic",
    "requires_cnic": "cnic",
    "domicile": "domicile",
    "requires_domicile": "domicile",
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _display(value) -> str:
    if value is None:
        return "not provided"
    if isinstance(value, bool):
        return "yes" if value else "no"
    return str(value)


def _skill_key(value: str) -> str:
    return catalog.canonical_key(value) or normalize(value)


def _evaluate(student: StudentProfile, opp: OpportunityRules, today: date) -> list[RuleResult]:
    results: list[RuleResult] = []
    evaluated: set[str] = set()

    def add(
        rule: str,
        status: str,
        reason: str,
        *,
        required: str | None = None,
        student_value: str | None = None,
        missing_field: str | None = None,
    ) -> None:
        results.append(
            RuleResult(
                rule=rule,
                status=status,
                reason=reason,
                required=required,
                student_value=student_value,
                missing_field=missing_field,
            )
        )

    # Education -----------------------------------------------------------
    req_edu = opp.education_level
    if req_edu == "Any":
        evaluated.add("education_level")
        add("Minimum education level", "NOT_APPLICABLE", "The provider states that any education level is accepted.")
    elif req_edu:
        evaluated.add("education_level")
        if not student.education_level:
            add(
                "Minimum education level",
                "MISSING_INFORMATION",
                f"A minimum of {req_edu} is required, but the student's education level was not provided.",
                required=req_edu,
                missing_field="education_level",
            )
        else:
            student_rank = EDUCATION_RANK.get(student.education_level, 0)
            required_rank = EDUCATION_RANK.get(req_edu, 0)
            if student_rank >= required_rank:
                add(
                    "Minimum education level",
                    "MATCHED",
                    f"{student.education_level} meets the minimum of {req_edu}.",
                    required=req_edu,
                    student_value=student.education_level,
                )
            else:
                add(
                    "Minimum education level",
                    "FAILED",
                    f"The minimum is {req_edu}; the student's level is {student.education_level}.",
                    required=req_edu,
                    student_value=student.education_level,
                )

    # CGPA ----------------------------------------------------------------
    if opp.min_cgpa is not None:
        evaluated.add("min_cgpa")
        if student.cgpa is None:
            add(
                "Minimum CGPA",
                "MISSING_INFORMATION",
                f"The provider requires a minimum CGPA of {opp.min_cgpa:.2f}, but no CGPA was provided.",
                required=f"{opp.min_cgpa:.2f}",
                missing_field="cgpa",
            )
        else:
            scale = student.cgpa_scale or 4.0
            effective = student.cgpa * (4.0 / scale)
            note = "" if scale == 4.0 else f" (converted from a {scale:.2f}-point scale)"
            if effective + 1e-9 >= opp.min_cgpa:
                add(
                    "Minimum CGPA",
                    "MATCHED",
                    f"CGPA {student.cgpa:.2f}{note} satisfies the published minimum of {opp.min_cgpa:.2f}.",
                    required=f"{opp.min_cgpa:.2f}",
                    student_value=f"{student.cgpa:.2f}",
                )
            else:
                add(
                    "Minimum CGPA",
                    "FAILED",
                    f"CGPA {student.cgpa:.2f}{note} is below the published minimum of {opp.min_cgpa:.2f}.",
                    required=f"{opp.min_cgpa:.2f}",
                    student_value=f"{student.cgpa:.2f}",
                )

    # Percentage ----------------------------------------------------------
    if opp.min_percentage is not None:
        evaluated.add("min_percentage")
        percentage = student.percentage
        source_note = ""
        if percentage is None and student.cgpa is not None:
            scale = student.cgpa_scale or 4.0
            percentage = student.cgpa / scale * 100
            source_note = " (converted from CGPA)"
        if percentage is None:
            add(
                "Minimum percentage",
                "MISSING_INFORMATION",
                f"The provider requires {opp.min_percentage:.2f}% but neither a percentage nor a CGPA was provided.",
                required=f"{opp.min_percentage:.2f}%",
                missing_field="percentage",
            )
        elif percentage + 1e-9 >= opp.min_percentage:
            add(
                "Minimum percentage",
                "MATCHED",
                f"{percentage:.2f}%{source_note} satisfies the published minimum of {opp.min_percentage:.2f}%.",
                required=f"{opp.min_percentage:.2f}%",
                student_value=f"{percentage:.2f}%",
            )
        else:
            add(
                "Minimum percentage",
                "FAILED",
                f"{percentage:.2f}%{source_note} is below the published minimum of {opp.min_percentage:.2f}%.",
                required=f"{opp.min_percentage:.2f}%",
                student_value=f"{percentage:.2f}%",
            )

    # Age -----------------------------------------------------------------
    if opp.min_age is not None or opp.max_age is not None:
        evaluated.add("age")
        if opp.min_age is not None and opp.max_age is not None:
            requirement = f"{opp.min_age}-{opp.max_age} years"
        elif opp.min_age is not None:
            requirement = f"at least {opp.min_age} years"
        else:
            requirement = f"at most {opp.max_age} years"
        if student.age is None:
            add(
                "Age restriction",
                "MISSING_INFORMATION",
                f"The provider publishes an age restriction ({requirement}) but the student's age was not provided.",
                required=requirement,
                missing_field="age",
            )
        else:
            within_min = opp.min_age is None or student.age >= opp.min_age
            within_max = opp.max_age is None or student.age <= opp.max_age
            if within_min and within_max:
                add(
                    "Age restriction",
                    "MATCHED",
                    f"Age {student.age} is within the published range ({requirement}).",
                    required=requirement,
                    student_value=str(student.age),
                )
            else:
                add(
                    "Age restriction",
                    "FAILED",
                    f"Age {student.age} is outside the published range ({requirement}).",
                    required=requirement,
                    student_value=str(student.age),
                )

    # Gender --------------------------------------------------------------
    if opp.gender and opp.gender != "Any":
        evaluated.add("gender")
        if not student.gender:
            add(
                "Gender requirement",
                "MISSING_INFORMATION",
                f"This opportunity is restricted to {opp.gender} applicants; gender was not provided.",
                required=opp.gender,
                missing_field="gender",
            )
        elif student.gender == opp.gender:
            add(
                "Gender requirement",
                "MATCHED",
                "The student's gender matches the published restriction.",
                required=opp.gender,
                student_value=student.gender,
            )
        else:
            add(
                "Gender requirement",
                "FAILED",
                f"This opportunity is restricted to {opp.gender} applicants.",
                required=opp.gender,
                student_value=student.gender,
            )
    elif opp.gender == "Any":
        evaluated.add("gender")
        add("Gender requirement", "NOT_APPLICABLE", "The provider states that any gender may apply.")

    # Districts -----------------------------------------------------------
    if opp.eligible_districts:
        evaluated.add("districts")
        if is_wildcard_scope(opp.eligible_districts):
            add("Eligible districts", "NOT_APPLICABLE", "The provider states that all districts are eligible.")
        elif not student.district:
            add(
                "Eligible districts",
                "MISSING_INFORMATION",
                f"Eligibility is limited to {join_list(opp.eligible_districts)}, but the student's district was not provided.",
                required=join_list(opp.eligible_districts),
                missing_field="district",
            )
        elif any(text_matches(student.district, item) for item in opp.eligible_districts):
            add(
                "Eligible districts",
                "MATCHED",
                f"{student.district} is listed as eligible.",
                required=join_list(opp.eligible_districts),
                student_value=student.district,
            )
        else:
            add(
                "Eligible districts",
                "FAILED",
                f"{student.district} is not in the published eligible districts: {join_list(opp.eligible_districts)}.",
                required=join_list(opp.eligible_districts),
                student_value=student.district,
            )

    # Provinces -----------------------------------------------------------
    if opp.eligible_provinces:
        evaluated.add("provinces")
        if is_wildcard_scope(opp.eligible_provinces):
            add("Eligible provinces", "NOT_APPLICABLE", "The provider states that all provinces are eligible.")
        elif not student.province:
            add(
                "Eligible provinces",
                "MISSING_INFORMATION",
                f"Eligibility is limited to {join_list(opp.eligible_provinces)}, but the student's province was not provided.",
                required=join_list(opp.eligible_provinces),
                missing_field="province",
            )
        elif any(text_matches(student.province, item) for item in opp.eligible_provinces):
            add(
                "Eligible provinces",
                "MATCHED",
                f"{student.province} is listed as eligible.",
                required=join_list(opp.eligible_provinces),
                student_value=student.province,
            )
        else:
            add(
                "Eligible provinces",
                "FAILED",
                f"{student.province} is not in the published eligible provinces: {join_list(opp.eligible_provinces)}.",
                required=join_list(opp.eligible_provinces),
                student_value=student.province,
            )

    # Degree programme ----------------------------------------------------
    if opp.required_programmes:
        evaluated.add("programmes")
        if is_wildcard_scope(opp.required_programmes):
            add("Required degree programme", "NOT_APPLICABLE", "The provider accepts any degree programme.")
        elif not student.degree_programme and not student.field_of_study:
            add(
                "Required degree programme",
                "MISSING_INFORMATION",
                f"The provider lists {join_list(opp.required_programmes)}, but the student's degree programme was not provided.",
                required=join_list(opp.required_programmes),
                missing_field="degree_programme",
            )
        else:
            candidate = student.degree_programme or student.field_of_study
            if any(text_matches(candidate, item) for item in opp.required_programmes):
                add(
                    "Required degree programme",
                    "MATCHED",
                    f"{candidate} matches a published programme.",
                    required=join_list(opp.required_programmes),
                    student_value=candidate,
                )
            else:
                add(
                    "Required degree programme",
                    "FAILED",
                    f"{candidate} is not one of the published programmes: {join_list(opp.required_programmes)}.",
                    required=join_list(opp.required_programmes),
                    student_value=candidate,
                )

    # Semester ------------------------------------------------------------
    if opp.semester_min is not None or opp.semester_max is not None:
        evaluated.add("semester")
        if opp.semester_min is not None and opp.semester_max is not None:
            window = f"semesters {opp.semester_min}-{opp.semester_max}"
        elif opp.semester_min is not None:
            window = f"semester {opp.semester_min} or later"
        else:
            window = f"semester {opp.semester_max} or earlier"
        if student.current_semester is None:
            add(
                "Eligible semester",
                "MISSING_INFORMATION",
                f"The provider restricts applications to {window}, but the student's current semester was not provided.",
                required=window,
                missing_field="current_semester",
            )
        elif (
            (opp.semester_min is None or student.current_semester >= opp.semester_min)
            and (opp.semester_max is None or student.current_semester <= opp.semester_max)
        ):
            add(
                "Eligible semester",
                "MATCHED",
                f"Semester {student.current_semester} is inside the published window ({window}).",
                required=window,
                student_value=str(student.current_semester),
            )
        else:
            add(
                "Eligible semester",
                "FAILED",
                f"Semester {student.current_semester} is outside the published window ({window}).",
                required=window,
                student_value=str(student.current_semester),
            )

    # Skills --------------------------------------------------------------
    if opp.required_skills:
        evaluated.add("skills")
        required = opp.required_skills
        if not student.skills:
            add(
                "Required skills",
                "MISSING_INFORMATION",
                f"The provider lists required skills ({join_list(required)}), but none were provided.",
                required=join_list(required),
                missing_field="skills",
            )
        else:
            student_keys = {_skill_key(item): item for item in student.skills}
            matched: list[str] = []
            missing: list[str] = []
            for item in required:
                if _skill_key(item) in student_keys:
                    matched.append(item)
                else:
                    missing.append(item)
            mode = "all" if opp.skill_match == "all" else "any"
            if mode == "all":
                ok = not missing
                if ok:
                    reason = f"All {len(required)} required skills are present."
                else:
                    reason = f"Missing required skills: {join_list(missing)}."
            else:
                ok = bool(matched)
                reason = (
                    f"At least one required skill is present ({join_list(matched)})."
                    if ok
                    else f"None of the required skills were found: {join_list(missing)}."
                )
            add(
                "Required skills",
                "MATCHED" if ok else "FAILED",
                reason,
                required=join_list(required),
                student_value=join_list(student.skills),
            )

    # Nationality ---------------------------------------------------------
    if opp.required_nationalities:
        evaluated.add("nationality")
        if is_wildcard_scope(opp.required_nationalities):
            add("Nationality requirement", "NOT_APPLICABLE", "The provider states that any nationality may apply.")
        elif not student.nationality:
            add(
                "Nationality requirement",
                "MISSING_INFORMATION",
                f"Nationality is restricted to {join_list(opp.required_nationalities)}, but the student's nationality was not provided.",
                required=join_list(opp.required_nationalities),
                missing_field="nationality",
            )
        elif any(text_matches(student.nationality, item) for item in opp.required_nationalities):
            add(
                "Nationality requirement",
                "MATCHED",
                "The student's nationality matches the published requirement.",
                required=join_list(opp.required_nationalities),
                student_value=student.nationality,
            )
        else:
            add(
                "Nationality requirement",
                "FAILED",
                f"Only {join_list(opp.required_nationalities)} applicants are eligible.",
                required=join_list(opp.required_nationalities),
                student_value=student.nationality,
            )

    # CNIC ----------------------------------------------------------------
    if opp.requires_cnic:
        evaluated.add("cnic")
        if student.has_cnic is None:
            add(
                "CNIC requirement",
                "MISSING_INFORMATION",
                "The provider requires a CNIC, but the student's CNIC status was not provided.",
                required="CNIC",
                missing_field="has_cnic",
            )
        elif student.has_cnic:
            add("CNIC requirement", "MATCHED", "A CNIC is available.", required="CNIC", student_value="yes")
        else:
            add("CNIC requirement", "FAILED", "The provider requires a CNIC.", required="CNIC", student_value="no")

    # Domicile ------------------------------------------------------------
    if opp.requires_domicile:
        evaluated.add("domicile")
        has_domicile = bool(student.domicile_district or student.domicile_province)
        if not has_domicile:
            add(
                "Domicile requirement",
                "MISSING_INFORMATION",
                "The provider requires a domicile certificate, but no domicile district or province was provided.",
                required="Domicile certificate",
                missing_field="domicile_district",
            )
        elif opp.eligible_districts and not is_wildcard_scope(opp.eligible_districts):
            domicile = student.domicile_district or student.domicile_province
            if any(text_matches(domicile, item) for item in opp.eligible_districts):
                add(
                    "Domicile requirement",
                    "MATCHED",
                    f"Domicile ({domicile}) is inside the eligible districts.",
                    required=join_list(opp.eligible_districts),
                    student_value=domicile,
                )
            else:
                add(
                    "Domicile requirement",
                    "FAILED",
                    f"Domicile ({domicile}) is outside the published eligible districts.",
                    required=join_list(opp.eligible_districts),
                    student_value=domicile,
                )
        else:
            add(
                "Domicile requirement",
                "MATCHED",
                "A domicile is available for the required proof.",
                required="Domicile certificate",
                student_value=student.domicile_district or student.domicile_province,
            )

    # Application window --------------------------------------------------
    if opp.deadline is not None:
        evaluated.add("deadline")
        if opp.deadline < today:
            add(
                "Application deadline",
                "FAILED",
                f"The application deadline was {opp.deadline.isoformat()} and has passed.",
                required=opp.deadline.isoformat(),
            )
        else:
            add(
                "Application deadline",
                "MATCHED",
                f"Applications close on {opp.deadline.isoformat()}.",
                required=opp.deadline.isoformat(),
            )
    if opp.opens_at is not None:
        evaluated.add("opens_at")
        if opp.opens_at > today:
            add(
                "Application window",
                "FAILED",
                f"Applications do not open until {opp.opens_at.isoformat()}.",
                required=opp.opens_at.isoformat(),
            )
        else:
            add(
                "Application window",
                "MATCHED",
                f"The application window opened on {opp.opens_at.isoformat()}.",
                required=opp.opens_at.isoformat(),
            )

    # Provider-specific requirements that need a human --------------------
    for item in opp.other_requirements:
        add(
            f"Published requirement: {item.label}",
            "MANUAL_REVIEW",
            item.description or "The provider publishes this requirement; verify it manually before applying.",
            required=item.label,
        )

    # Unknown criteria (never failures) -----------------------------------
    for key in opp.unknown_criteria:
        canonical = _FIELD_ALIASES.get(normalize(key), normalize(key))
        if canonical in evaluated:
            continue
        add(
            f"Unknown criterion: {key}",
            "MISSING_INFORMATION",
            _MISSING_REASON,
            required=key,
        )
        evaluated.add(canonical)

    # Explicitly non-applicable criteria ----------------------------------
    for key in opp.not_applicable:
        canonical = _FIELD_ALIASES.get(normalize(key), normalize(key))
        if canonical in evaluated:
            continue
        add(
            f"Criterion: {key}",
            "NOT_APPLICABLE",
            "The provider states that this criterion does not apply to this opportunity.",
        )
        evaluated.add(canonical)

    return results


def evaluate_eligibility(
    student: StudentProfile,
    opportunity: OpportunityRules,
    *,
    today: date | None = None,
) -> EligibilityResult:
    evaluated_on = today or date.today()
    rules = _evaluate(student, opportunity, evaluated_on)

    counts = {status: 0 for status in ("MATCHED", "FAILED", "MISSING_INFORMATION", "NOT_APPLICABLE", "MANUAL_REVIEW")}
    for rule in rules:
        counts[rule.status] += 1

    missing_information: list[str] = []
    for rule in rules:
        if rule.missing_field and rule.missing_field not in missing_information:
            missing_information.append(rule.missing_field)

    manual_review = [
        rule.rule.split(": ", 1)[1] if ": " in rule.rule else rule.rule
        for rule in rules
        if rule.status in ("MANUAL_REVIEW", "MISSING_INFORMATION") and rule.missing_field is None
    ]

    if counts["FAILED"]:
        status = "NOT_ELIGIBLE"
        summary = "The profile does not meet at least one mandatory published requirement."
    elif counts["MISSING_INFORMATION"] or counts["MANUAL_REVIEW"]:
        if counts["MATCHED"]:
            status = "POTENTIALLY_ELIGIBLE"
            summary = "Some published requirements match, but more information is needed before eligibility can be confirmed."
        else:
            status = "NEEDS_MORE_INFORMATION"
            summary = "There is not enough information to evaluate the published requirements."
    elif counts["MATCHED"]:
        status = "ELIGIBLE"
        summary = "The profile satisfies every published eligibility rule that applies."
    else:
        status = "NEEDS_MORE_INFORMATION"
        summary = "No published eligibility rules could be evaluated for this opportunity."

    return EligibilityResult(
        status=status,
        summary=summary,
        results=rules,
        missing_information=missing_information,
        manual_review=manual_review,
        counts=counts,
        opportunity_id=opportunity.id,
        opportunity_title=opportunity.title,
        source_url=opportunity.source_url,
        source_checked_on=opportunity.source_checked_on.isoformat() if opportunity.source_checked_on else None,
        verification_status=opportunity.verification_status,
        checked_at=utc_now_iso(),
        disclaimer=DISCLAIMER,
    )