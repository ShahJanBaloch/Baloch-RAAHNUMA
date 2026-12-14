"""Pydantic request and response schemas.

Requests accept both camelCase (the Express API convention) and snake_case
keys. Responses follow the snake_case field names used in the module specs.
"""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)
from pydantic.alias_generators import to_camel

EDUCATION_LEVELS = ("Matric", "Intermediate", "Bachelor", "Master", "MPhil", "PhD", "Any")
_EDUCATION_ALIASES = {
    "matric": "Matric",
    "matriculation": "Matric",
    "ssc": "Matric",
    "intermediate": "Intermediate",
    "inter": "Intermediate",
    "fsc": "Intermediate",
    "hssc": "Intermediate",
    "bachelor": "Bachelor",
    "bachelors": "Bachelor",
    "bs": "Bachelor",
    "undergraduate": "Bachelor",
    "master": "Master",
    "masters": "Master",
    "ms": "Master",
    "mphil": "MPhil",
    "phd": "PhD",
    "doctorate": "PhD",
    "any": "Any",
}

VERIFICATION_STATUSES = ("unverified", "pending_review", "verified", "rejected", "expired")
ELIGIBILITY_OUTCOMES = (
    "ELIGIBLE",
    "POTENTIALLY_ELIGIBLE",
    "NOT_ELIGIBLE",
    "NEEDS_MORE_INFORMATION",
)
RULE_STATUSES = ("MATCHED", "FAILED", "MISSING_INFORMATION", "NOT_APPLICABLE", "MANUAL_REVIEW")


def _canonical_education(value: str | None) -> str | None:
    if value is None or not str(value).strip():
        return None
    key = str(value).strip().lower().replace(".", "")
    if key not in _EDUCATION_ALIASES:
        raise ValueError(f"Unknown education level '{value}'.")
    return _EDUCATION_ALIASES[key]


def _canonical_gender(value: str | None, allow_any: bool) -> str | None:
    if value is None or not str(value).strip():
        return None
    key = str(value).strip().lower()
    mapping = {"male": "Male", "female": "Female", "other": "Other"}
    if allow_any and key == "any":
        return "Any"
    if key not in mapping:
        raise ValueError(f"Unknown gender '{value}'.")
    return mapping[key]


def _clean_list(values: list[str] | None) -> list[str]:
    if isinstance(values, str):
        raise ValueError("Provide a list of values, not a single string.")
    if not values:
        return []
    seen: set[str] = set()
    cleaned: list[str] = []
    for raw in values:
        item = str(raw).strip()
        key = item.lower()
        if item and key not in seen:
            seen.add(key)
            cleaned.append(item)
    return cleaned


class ApiRequest(BaseModel):
    model_config = ConfigDict(
        populate_by_name=True,
        alias_generator=to_camel,
        extra="ignore",
        str_strip_whitespace=True,
    )


class StudentProfile(ApiRequest):
    education_level: str | None = None
    degree_programme: str | None = Field(default=None, max_length=160)
    field_of_study: str | None = Field(default=None, max_length=160)
    current_semester: int | None = Field(default=None, ge=1, le=12)
    cgpa: float | None = Field(default=None, ge=0, le=10)
    cgpa_scale: float | None = Field(default=None, gt=0, le=10)
    percentage: float | None = Field(default=None, ge=0, le=100)
    district: str | None = Field(default=None, max_length=120)
    province: str | None = Field(default=None, max_length=120)
    age: int | None = Field(default=None, ge=10, le=80)
    gender: str | None = None
    skills: list[str] = Field(default_factory=list)
    interests: list[str] = Field(default_factory=list)
    nationality: str | None = Field(default=None, max_length=80)
    graduation_status: str | None = Field(default=None, max_length=40)
    has_cnic: bool | None = None
    domicile_district: str | None = Field(default=None, max_length=120)
    domicile_province: str | None = Field(default=None, max_length=120)
    experience_years: float | None = Field(default=None, ge=0, le=60)

    @field_validator("education_level", mode="before")
    @classmethod
    def _education(cls, value):
        return _canonical_education(value)

    @field_validator("gender", mode="before")
    @classmethod
    def _gender(cls, value):
        return _canonical_gender(value, allow_any=False)

    @field_validator("skills", "interests", mode="before")
    @classmethod
    def _lists(cls, value):
        return _clean_list(value)

    @model_validator(mode="after")
    def _scale(self):
        if self.cgpa is not None and self.cgpa_scale is not None and self.cgpa > self.cgpa_scale:
            raise ValueError("cgpa cannot be greater than cgpa_scale.")
        if self.cgpa is not None and self.cgpa > 4 and self.cgpa_scale is None:
            raise ValueError("cgpa above 4.00 requires cgpa_scale.")
        return self


class OtherRequirement(ApiRequest):
    label: str = Field(min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=600)


class RequiredDocument(ApiRequest):
    name: str = Field(min_length=2, max_length=150)
    mandatory: bool = True
    condition: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=300)


class OpportunityRules(ApiRequest):
    id: int | str | None = None
    title: str | None = None
    organization: str | None = None
    category: str | None = None
    description: str | None = None
    location: str | None = None
    district: str | None = None
    geographic_scope: str | None = None
    education_level: str | None = None
    min_cgpa: float | None = Field(default=None, ge=0, le=4)
    min_percentage: float | None = Field(default=None, ge=0, le=100)
    min_age: int | None = Field(default=None, ge=10, le=80)
    max_age: int | None = Field(default=None, ge=10, le=80)
    gender: str | None = "Any"
    eligible_districts: list[str] = Field(default_factory=list)
    eligible_provinces: list[str] = Field(default_factory=list)
    required_programmes: list[str] = Field(default_factory=list)
    semester_min: int | None = Field(default=None, ge=1, le=12)
    semester_max: int | None = Field(default=None, ge=1, le=12)
    required_skills: list[str] = Field(default_factory=list)
    skill_match: Literal["all", "any"] = "all"
    required_nationalities: list[str] = Field(default_factory=list)
    requires_cnic: bool = False
    requires_domicile: bool = False
    other_requirements: list[OtherRequirement] = Field(default_factory=list)
    unknown_criteria: list[str] = Field(default_factory=list)
    not_applicable: list[str] = Field(default_factory=list)
    required_documents: list[RequiredDocument] = Field(default_factory=list)
    application_procedure: str | None = None
    application_url: str | None = None
    source_url: str | None = None
    source_checked_on: date | None = None
    verification_status: str | None = None
    is_demo: bool | None = None
    deadline: date | None = None
    opens_at: date | None = None
    tags: list[str] = Field(default_factory=list)

    @field_validator("education_level", mode="before")
    @classmethod
    def _education(cls, value):
        return _canonical_education(value)

    @field_validator("gender", mode="before")
    @classmethod
    def _gender(cls, value):
        return _canonical_gender(value, allow_any=True) or "Any"

    @field_validator(
        "eligible_districts",
        "eligible_provinces",
        "required_programmes",
        "required_skills",
        "required_nationalities",
        "unknown_criteria",
        "not_applicable",
        "tags",
        mode="before",
    )
    @classmethod
    def _lists(cls, value):
        return _clean_list(value)

    @field_validator("verification_status", mode="before")
    @classmethod
    def _verification(cls, value):
        if value is None or not str(value).strip():
            return None
        key = str(value).strip().lower()
        if key not in VERIFICATION_STATUSES:
            raise ValueError(f"Unknown verification status '{value}'.")
        return key

    @model_validator(mode="after")
    def _bounds(self):
        if self.min_age is not None and self.max_age is not None and self.min_age > self.max_age:
            raise ValueError("min_age cannot be greater than max_age.")
        if self.semester_min is not None and self.semester_max is not None and self.semester_min > self.semester_max:
            raise ValueError("semester_min cannot be greater than semester_max.")
        return self


class MatchingWeights(ApiRequest):
    education: float = Field(default=0.30, ge=0, le=1)
    academic: float = Field(default=0.25, ge=0, le=1)
    field_of_interest: float = Field(default=0.20, ge=0, le=1)
    skills: float = Field(default=0.15, ge=0, le=1)
    geography: float = Field(default=0.10, ge=0, le=1)

    @model_validator(mode="after")
    def _sum(self):
        if sum(self.model_dump().values()) <= 0:
            raise ValueError("At least one matching weight must be greater than zero.")
        return self

    def normalized(self) -> dict[str, float]:
        raw = self.model_dump()
        total = sum(raw.values())
        return {key: value / total for key, value in raw.items()}


class EligibilityCheckRequest(ApiRequest):
    student: StudentProfile
    opportunity: OpportunityRules | None = None
    opportunity_id: int | None = Field(default=None, gt=0)

    @model_validator(mode="after")
    def _target(self):
        if self.opportunity is None and self.opportunity_id is None:
            raise ValueError("Provide an opportunity object or opportunity_id.")
        return self


class EligibilityBatchRequest(ApiRequest):
    student: StudentProfile
    opportunities: list[OpportunityRules] = Field(min_length=1, max_length=50)


class MatchingRequest(ApiRequest):
    student: StudentProfile
    opportunities: list[OpportunityRules] = Field(default_factory=list)
    weights: MatchingWeights = Field(default_factory=MatchingWeights)
    limit: int = Field(default=10, ge=1, le=200)
    include_ineligible: bool = False
    use_text_similarity: bool = True
    load_from_backend: bool = False

    @model_validator(mode="after")
    def _corpus(self):
        if not self.opportunities and not self.load_from_backend:
            raise ValueError("Provide opportunities or set load_from_backend=true.")
        if len(self.opportunities) > 200:
            raise ValueError("At most 200 opportunities can be scored per request.")
        return self


class ChecklistRequest(ApiRequest):
    student: StudentProfile | None = None
    opportunity: OpportunityRules | None = None
    opportunity_id: int | None = Field(default=None, gt=0)
    completed_items: list[str] = Field(default_factory=list)
    persist_application_id: int | None = Field(default=None, gt=0)

    @model_validator(mode="after")
    def _target(self):
        if self.opportunity is None and self.opportunity_id is None:
            raise ValueError("Provide an opportunity object or opportunity_id.")
        return self


class SkillGapRequest(ApiRequest):
    student_skills: list[str] = Field(default_factory=list)
    required_skills: list[str] = Field(min_length=1, max_length=50)
    preferred_career_field: str | None = Field(default=None, max_length=120)
    opportunity_title: str | None = Field(default=None, max_length=200)

    @field_validator("student_skills", "required_skills", mode="before")
    @classmethod
    def _lists(cls, value):
        return _clean_list(value)


# --------------------------------------------------------------------------- #
# Responses (snake_case, as documented in the module specifications)           #
# --------------------------------------------------------------------------- #


class RuleResult(BaseModel):
    rule: str
    status: Literal["MATCHED", "FAILED", "MISSING_INFORMATION", "NOT_APPLICABLE", "MANUAL_REVIEW"]
    reason: str
    required: str | None = None
    student_value: str | None = None
    missing_field: str | None = None


class EligibilityResult(BaseModel):
    status: Literal["ELIGIBLE", "POTENTIALLY_ELIGIBLE", "NOT_ELIGIBLE", "NEEDS_MORE_INFORMATION"]
    summary: str
    results: list[RuleResult]
    missing_information: list[str] = Field(default_factory=list)
    manual_review: list[str] = Field(default_factory=list)
    counts: dict[str, int] = Field(default_factory=dict)
    opportunity_id: int | str | None = None
    opportunity_title: str | None = None
    source_url: str | None = None
    source_checked_on: str | None = None
    verification_status: str | None = None
    checked_at: str
    disclaimer: str


class BatchEligibilityResult(BaseModel):
    student_summary: list[str] = Field(default_factory=list)
    counts: dict[str, int] = Field(default_factory=dict)
    results: list[EligibilityResult]


class FactorScore(BaseModel):
    factor: Literal["education", "academic", "field_of_interest", "skills", "geography"]
    weight: float
    score: float
    reason: str


class Recommendation(BaseModel):
    opportunity_id: int | str | None = None
    title: str | None = None
    organization: str | None = None
    category: str | None = None
    relevance_score: float
    eligibility_status: Literal["ELIGIBLE", "POTENTIALLY_ELIGIBLE", "NOT_ELIGIBLE", "NEEDS_MORE_INFORMATION"]
    matched_factors: list[FactorScore]
    missing_requirements: list[str] = Field(default_factory=list)
    recommendation_explanation: str
    eligibility: EligibilityResult | None = None
    source_url: str | None = None
    source_checked_on: str | None = None
    deadline: str | None = None
    is_expired: bool = False
    is_demo: bool | None = None


class MatchingResult(BaseModel):
    generated_at: str
    weights: dict[str, float]
    missing_profile_information: list[str] = Field(default_factory=list)
    recommendations: list[Recommendation]
    evaluated_count: int
    excluded_not_eligible: int
    disclaimer: str


class DocumentItem(BaseModel):
    name: str
    required: bool
    condition: str | None = None
    guidance: str | None = None


class TaskItem(BaseModel):
    order: int
    task: str
    source: Literal["published", "general"]


class CompletionStatus(BaseModel):
    status: Literal["COMPLETE", "PARTIAL", "NOT_STARTED", "NO_PUBLISHED_REQUIREMENTS"]
    completed_required: int
    total_required: int
    percentage: float | None
    completed_items: list[str] = Field(default_factory=list)


class PersistenceResult(BaseModel):
    requested: bool
    saved: bool
    application_id: int | None = None
    error: str | None = None


class ChecklistResult(BaseModel):
    opportunity_id: int | str | None = None
    opportunity_title: str | None = None
    deadline: str | None = None
    opens_at: str | None = None
    days_remaining: int | None = None
    is_expired: bool = False
    is_open: bool = True
    required_documents: list[DocumentItem] = Field(default_factory=list)
    optional_documents: list[DocumentItem] = Field(default_factory=list)
    tasks: list[TaskItem] = Field(default_factory=list)
    preparation_guidance: list[str] = Field(default_factory=list)
    completion: CompletionStatus
    source_url: str | None = None
    source_checked_on: str | None = None
    verification_status: str | None = None
    is_demo: bool | None = None
    notes: list[str] = Field(default_factory=list)
    persistence: PersistenceResult | None = None


class LearningResource(BaseModel):
    title: str
    provider: str
    url: str
    type: str


class SkillRecommendation(BaseModel):
    skill: str
    display_name: str
    priority: Literal["High", "Medium", "Low"]
    reason: str
    prerequisites: list[str] = Field(default_factory=list)
    resources: list[LearningResource] = Field(default_factory=list)


class SkillGapResult(BaseModel):
    matched_skills: list[str]
    missing_skills: list[str]
    coverage_percentage: float | None
    coverage_note: str
    recommendations: list[SkillRecommendation]
    preferred_career_field: str | None = None
    evaluated_at: str
    disclaimer: str


# Envelopes ------------------------------------------------------------------


class EligibilityEnvelope(BaseModel):
    success: bool = True
    message: str
    data: EligibilityResult


class BatchEligibilityEnvelope(BaseModel):
    success: bool = True
    message: str
    data: BatchEligibilityResult


class MatchingEnvelope(BaseModel):
    success: bool = True
    message: str
    data: MatchingResult


class ChecklistEnvelope(BaseModel):
    success: bool = True
    message: str
    data: ChecklistResult


class SkillGapEnvelope(BaseModel):
    success: bool = True
    message: str
    data: SkillGapResult


class HealthEnvelope(BaseModel):
    success: bool = True
    message: str
    data: dict

# --------------------------------------------------------------------------- #
# Module 8A: optional feedback text analysis                                   #
# --------------------------------------------------------------------------- #


class FeedbackEntry(ApiRequest):
    overall_rating: int | None = Field(default=None, ge=1, le=5)
    most_useful_feature: str | None = Field(default=None, max_length=120)
    main_difficulty: str | None = Field(default=None, max_length=1000)
    suggestions: str | None = Field(default=None, max_length=1000)
    created_at: str | None = Field(default=None, max_length=10)


class FeedbackAnalysisRequest(ApiRequest):
    feedback: list[FeedbackEntry] = Field(default_factory=list, max_length=2000)


class FeedbackFrequency(BaseModel):
    text: str
    count: int


class FeedbackTheme(BaseModel):
    theme: str
    count: int
    keywords: list[str] = Field(default_factory=list)
    examples: list[str] = Field(default_factory=list)


class SatisfactionTrendPoint(BaseModel):
    month: str
    average: float | None = None
    count: int


class FeedbackAnalysisResult(BaseModel):
    sample_size: int
    reliability: Literal["insufficient_sample", "descriptive_only"]
    average_satisfaction: float | None = None
    satisfaction_distribution: dict[str, int] = Field(default_factory=dict)
    satisfaction_trend: list[SatisfactionTrendPoint] = Field(default_factory=list)
    suggestion_themes: list[FeedbackTheme] = Field(default_factory=list)
    frequent_terms: list[FeedbackFrequency] = Field(default_factory=list)
    difficulties: list[FeedbackFrequency] = Field(default_factory=list)
    original_suggestions: list[str] = Field(default_factory=list)
    original_difficulties: list[str] = Field(default_factory=list)
    summary: str
    disclaimer: str


class FeedbackAnalysisEnvelope(BaseModel):
    success: bool = True
    message: str
    data: FeedbackAnalysisResult
