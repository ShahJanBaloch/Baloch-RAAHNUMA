# AI Eligibility and Application Guidance - Existing-System Audit

**Audit date:** 2026-12-14  
**Scope:** Express API, MySQL schema, React frontend, FastAPI intelligence service, and existing tests.

## Executive summary

The project already implements a strong first-generation eligibility, discovery, checklist, skill-gap, document-vault, and source-verification product. It should be extended rather than rewritten.

The largest missing foundations are:

1. Confirmed-document extraction and review.
2. Persistent, auditable eligibility assessments.
3. Admin approval state for opportunity eligibility and document requirements.
4. A clearer distinction between mandatory and preferred qualifications.
5. Document status/expiry and private document metadata.
6. Complete profile fields such as nationality and graduation status.

No OCR package or extracted-document table is present. The existing document vault stores private files but does not extract or confirm their contents.

## Existing implementation

### Student profile

- Student profile exists in `student_profiles`.
- Existing fields include phone, city, province, district, education level, field of study, degree programme, semester, institution, graduation year, CGPA and CGPA scale, date of birth, gender, CNIC availability, domicile, experience, skills, interests, and bio.
- Profile endpoints require student authentication and update MySQL in a transaction.
- Profile completeness is calculated before personalized recommendations are enabled.

### Private document vault

- `student_documents` and `/api/students/documents` provide private upload, replacement, download, list, and delete operations.
- Files are stored outside the web root and streamed only after ownership validation.
- Accepted formats are PDF, JPG, PNG, and WEBP.
- Upload size is limited by environment configuration.
- One file is stored per student/document type.

### Deterministic eligibility engine

- The Python intelligence service evaluates education, CGPA, percentage, age, gender, domicile/provinces, programmes, semester, CNIC, domicile and skills.
- Unknown mandatory information produces missing/needs-review outcomes rather than confirmed eligibility.
- Confirmed failed mandatory conditions produce not-eligible.
- Rules are explainable and include matched/failed/missing reason entries.

### Personalized discovery

- `/api/students/dashboard` groups confirmed eligible opportunities and exploration opportunities.
- Confirmed eligible opportunities are separated from needs-review opportunities.
- Dashboard data includes closing-soon, recently-added, saved, tracked progress, and profile-completion information.
- Recommendations are cached for 60 seconds and recalculated from profile and catalog versions.

### Application checklists

- `opportunity_documents` stores provider-published required/optional document names.
- The checklist engine compares published requirements and student completion items.
- It has offer/institute application progress tracking and a private document vault.
- Checklist UI can show and track requirements.

### Skill-gap guidance

- `/api/intelligence/skills/analyze` identifies matching/missing required skills.
- It provides priority, prerequisites, reasons, and curated learning resources.
- The engine degrades safely when curated resources are unavailable.

### Admin verification

- Admin routes require database-backed role checks.
- Admin verification endpoint supports unverified, pending review, verified, rejected, and expired statuses.
- Verification requires an original source URL and source-check date before marking verified.
- Verification actions are append-only in `verification_logs`.
- Admin UI provides source/listing verification and a basic rules editor.

## Missing or incomplete functionality

### 1. Document extraction

| Required capability | Existing state | Gap |
|---|---|---|
| PDF/image upload | Implemented | No OCR or text extraction |
| Identify document type | UI uses a manually entered document type | No extraction/classification |
| Extract CGPA, degree, institution, dates | Not present | No confirmed document-data pipeline |
| CV skill/certification extraction | Not present | No structured extraction |
| Student review/confirmation | Not present | No extracted-data review or confirmation |
| Document expiry/needs update | Not present | No valid-from/valid-until status |

### 2. Eligibility assessment auditability

- Eligibility is calculated dynamically through the intelligence proxy.
- No assessment table stores the profile version, opportunity version, result, reasons, or `eligibility_assessment_reasons`.
- No profile/document verification flag is recorded per profile field.
- A profile update invalidates recommendations through profile data and catalog signature, but results are not durable or point-in-time auditable.

### 3. Profile completeness

Missing profile fields include, at minimum:

- Nationality
- Graduation status (separate from graduation year)
- Research experience
- Projects
- Certifications
- Languages
- Previous qualification summary
- Expected graduation date as a separate field

The profile already contains institution, degree, semester, CGPA, experience, skills and interests.

### 4. Structured eligibility approval

`eligibility_rules` contains many useful fields, but there is no verification/approval state indicating whether the criteria are:

- Admin approved
- Extracted but pending
- Provider-verified
- Changed after a source review

Unverified opportunity criteria can still be supplied to the engine where present.

### 5. Mandatory versus preferred requirements

- Required skills are stored in `opportunity_skills`.
- The engine handles mandatory skills as eligibility requirements.
- There is no separate preferred-skills or preferred-qualification field.
- The skill-gap UI can separate required skills from unrelated profile skills, but it does not distinguish mandatory eligibility gaps from preferred qualifications supplied by the provider.

### 6. Document requirements

`opportunity_documents` stores document name, mandatory flag, and notes. Missing improvements include:

- Admin review/approval status
- Document validity/expiry metadata
- Provider source/evidence link for each requirement
- Automatic type matching robust to abbreviations and synonyms
- Student checklist state such as missing, available, needs update, expired, or manual review

### 7. Admin tools

Existing:

- Dashboard totals
- Manage opportunities
- Basic eligibility rules editor
- Source and listing verification
- Analytics and progress review

Missing:

- `Needs Correction` verification status
- Eligibility criteria approval workflow
- Per-opportunity document checklist approval
- Broken-link monitoring
- Eligibility/document completeness filters
- Full opportunity audit history beyond source/listing verification logs
- Admin audit log for every opportunity field change

### 8. Security and privacy

Good:

- JWT authentication
- Database-backed role checks
- Private document download ownership check
- Files outside the web root
- One public upload MIME allowlist
- Parameterized SQL and Zod validation

Gaps:

- Raw document encryption at rest is not implemented.
- Document files have no recorded extraction/confirmation metadata.
- Download is private but replacement/removal has no audit event.
- No explicit data-retention/deletion policy UI.
- The admin cannot review or administer student documents.

## Schema gap assessment

### Reusable existing tables

- `student_profiles`
- `student_skills`
- `student_interests`
- `eligibility_rules`
- `opportunity_documents`
- `student_documents`
- `student_opportunity_progress`
- `verification_logs`
- `opportunities`
- `opportunity_sources`

### Minimum additional model

The implementation should adapt the existing schema before adding broad duplicate entities.

Recommended additions:

1. Student profile/document verification metadata.
2. `extracted_document_data` or one confirmed extracted-data table.
3. `eligibility_assessments`.
4. `eligibility_assessment_reasons`.
5. `opportunity_eligibility_reviews` or approved-verison fields on `eligibility_rules`.
6. `opportunity_document_reviews`.
7. `opportunity_audit_logs` or a generalized admin audit table.
8. Document status/validity metadata on `student_documents`.
9. Preferred qualification and skill tables, separated from mandatory `opportunity_skills`.

No migration or production database update was made during this audit.

## Implementation sequencing

### Phase 1: Complete this audit

Status: complete.

### Phase 2: Minimum database migration and approval model
Status: in progress; fresh-database schema and the idempotent migration foundation are implemented.

Implemented model additions:

- Student nationality and graduation status fields.
- Eligibility and document review status/version fields.
- Preferred-skills table separated from mandatory skills.
- Private document validity and extraction status metadata.
- Extracted document data with student confirmation state.
- Versioned eligibility assessment and reason tables.
- Opportunity field-change audit table.

Migration:

- `backend/database/migrations/006_ai_feature_phase2.sql`
- `backend/scripts/migrate-006.js`
- `npm run db:migrate:006`

The migration has not been run against any database. Existing live database values and opportunity records remain untouched.

### Phase 3: Document vault and extraction

- Add OCR/document extraction behind an internal service.
- Present uncertain fields for student confirmation.
- Never overwrite profile fields automatically.
- Add missing/needs-update/expired/manual-review states.

### Phase 4: Deterministic eligibility hardening

- Add graduation status and nationality fields.
- Separate mandatory and preferred requirements.
- Persist only admin-approved criteria for confirmed eligibility.
- Store profile/opportunity/document versions with every assessment.
- Trigger reassessment on profile, document, and opportunity changes.

### Phase 5: Student dashboard and UI

- Add only confirmed ELIGIBLE items to the main recommendations section.
- Keep needs-review and not-eligible in separate sections.
- Add application checklist status and skill-gap separation.
- Add a clear provider-final-decision disclaimer.

### Phase 6: Admin workflows and monitoring

- Add complete verification workflow including needs correction.
- Add broken-link and missing-criteria reporting.
- Add document requirement review.
- Add audit history and field-level diffs.

### Phase 7: Security, performance, and tests

- Add ownership and cross-student isolation tests.
- Add extraction and confirmation tests.
- Add mandatory/optional eligibility tests.
- Test reassessment invalidation and persisted reasoning.
- Add retention/deletion controls and private storage checks.

## Acceptance gaps

The existing suite appears to cover many engine outcomes and private document uploads, but the following acceptance requirements are not fully proven in the current implementation:

- Transcript extraction and confirmed CGPA
- Completed-degree versus sixth-semester distinction
- Domicile certificate as a missing needs-review condition
- Main recommendations containing only confirmed eligible items
- Uploaded versus missing application documents
- Mandatory eligibility gap versus preferred skill improvement
- Admin approval before criteria affect eligibility
- Profile/opportunity change reassessment
- Cross-student document isolation
- Assessment/profile/opportunity version persistence

## Safety decision

Implementation will proceed in phases. Eligibility must remain unavailable or needs-review until mandatory profile/document fields are confirmed and opportunity criteria are approved. No provider application will be submitted by this platform.
