# Raah-E-Youth Portal Intelligence Service

Deterministic Python engines behind eligibility, matching, application
checklists and skill-gap analysis. The service is **internal-only**: the React
app talks to the Express proxy in `backend/src/routes/intelligence.routes.js`,
which authenticates the student and forwards over HTTP.

- FastAPI + Pydantic v2, Python 3.11+
- No model training, no opaque scores, no selection predictions
- Every response uses the same `{ success, message, data }` envelope as Express
- All rules live under `app/engines/`; routes only validate and delegate

---

## 1. Layout

```
intelligence/
├── app/
│   ├── config.py              # Settings from environment variables
│   ├── schemas.py             # Pydantic request/response models
│   ├── errors.py              # ServiceError family -> error envelope
│   ├── envelope.py            # ok() / error_payload()
│   ├── normalize.py           # Text, scope and education normalisation
│   ├── text.py                # Token coverage + optional TF-IDF cosine
│   ├── catalog.py             # Skill catalog loader
│   ├── resources/skills_catalog.json
│   ├── engines/
│   │   ├── eligibility.py     # Rule evaluation and outcome aggregation
│   │   ├── matching.py        # Weighted relevance scoring
│   │   ├── checklist.py       # Published-document checklist generator
│   │   └── skill_gap.py       # Coverage and learning priorities
│   ├── repositories/backend.py# Express client (service account)
│   └── api/                   # Routers + dependencies
├── tests/                     # pytest suite (no MySQL required)
├── requirements.txt
├── pytest.ini
└── .env.example
```

---

## 2. Endpoints

Direct service routes (internal):

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness; stays open when a service key is set |
| POST | `/api/v1/eligibility/check` | One student vs one opportunity |
| POST | `/api/v1/eligibility/batch` | One student vs up to 50 opportunities |
| POST | `/api/v1/matching/recommend` | Weighted recommendations |
| POST | `/api/v1/checklist/generate` | Document checklist, optional persistence |
| POST | `/api/v1/skills/analyze` | Coverage and prioritized learning path |
| POST | `/api/v1/feedback/analyze` | Descriptive, small-sample-aware feedback themes |

Student-facing equivalents are proxied by Express under
`/api/intelligence/...` (see [API_DOCUMENTATION.md](file:///S:/Raahnumah/docs/API_DOCUMENTATION.md) §4.7).

Interactive documentation: `http://127.0.0.1:8001/docs` (Swagger UI) and
`/redoc`. OpenAPI JSON: `/openapi.json`.

---

## 3. Setup and run

### Python service

```bash
cd S:/Raahnumah/intelligence
python -m venv .venv
source .venv/Scripts/activate          # Windows Git Bash
python -m pip install -r requirements.txt
cp .env.example .env                   # then edit values
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

On Windows, always use `python -m pip` (a bare `pip.exe` may be blocked by
Application Control). If FastAPI import fails with
`DLL load failed ... policy has blocked this file` for `ujson`, remove the
optional accelerator: `python -m pip uninstall -y ujson`.

### Express backend

```bash
cd S:/Raahnumah/backend
npm install
# .env additions:
#   INTELLIGENCE_URL=http://127.0.0.1:8001
#   INTELLIGENCE_API_KEY=   (same value as Python, or blank locally)
npm start
```

The backend stays on `http://localhost:5000`; the Python service runs beside
it on `127.0.0.1:8001`. Neither service needs to be exposed to the internet.

### Tests

```bash
cd S:/Raahnumah/intelligence
python -m pytest -q
```

The suite uses Starlette's `TestClient`; it does **not** need MySQL, the
Express server, or network access.

---

## 4. Configuration

| Variable | Default | Notes |
| --- | --- | --- |
| `INTELLIGENCE_ENV` | `development` | Reported by `/health` |
| `INTELLIGENCE_HOST` | `127.0.0.1` | Keep loopback; never `0.0.0.0` in production |
| `INTELLIGENCE_PORT` | `8001` | |
| `INTELLIGENCE_CORS_ORIGINS` | local dev origins | Comma-separated allowlist, never `*` |
| `INTELLIGENCE_API_KEY` | unset | When set, module routes require `X-Service-Key` |
| `RAAHNUMA_BACKEND_URL` | `http://localhost:5000/api` | Express base URL |
| `RAAHNUMA_SERVICE_EMAIL` | unset | Service account for opportunity reads |
| `RAAHNUMA_SERVICE_PASSWORD` | unset | |
| `INTELLIGENCE_UPSTREAM_TIMEOUT` | `10` | Seconds |

`GET /health` reports `backend_configured`, so a missing service account is
visible without calling a route that needs it.

---

## 5. Eligibility logic

### Inputs

Student: education level, degree programme/field, semester, CGPA (and scale),
percentage, district, province, age, gender, skills, interests, nationality,
CNIC availability, domicile, experience.

Opportunity: minimum education, min CGPA/percentage, age limits, gender,
eligible districts/provinces, required programmes, required skills
(`all`/`any`), nationalities, CNIC/domicile requirements, other published
requirements, unknown criteria, explicit not-applicable criteria, deadlines and
opening dates.

### Rule statuses

| Status | Meaning |
| --- | --- |
| `MATCHED` | The student satisfies a published rule |
| `FAILED` | The student violates a published rule |
| `MISSING_INFORMATION` | The rule exists but a student value was not supplied |
| `NOT_APPLICABLE` | The provider states the criterion does not apply |
| `MANUAL_REVIEW` | A published requirement needs human verification |

### Outcome aggregation

1. Any `FAILED` → `NOT_ELIGIBLE`
2. Else any `MISSING_INFORMATION`/`MANUAL_REVIEW`:
   - with at least one `MATCHED` → `POTENTIALLY_ELIGIBLE`
   - otherwise → `NEEDS_MORE_INFORMATION`
3. Else at least one `MATCHED` → `ELIGIBLE`
4. Else → `NEEDS_MORE_INFORMATION`

Hard guarantees:

- A missing student value is **never** treated as a match.
- A criterion the provider does not publish is **never** treated as a failure;
  it is surfaced for manual review.
- No rule is invented. Unknown criteria are preserved verbatim.
- An expired deadline or a not-yet-open window is a hard `FAILED` rule.

Education ranks: Matric 1, Intermediate 2, Bachelor 3, Master 4, MPhil 5,
PhD 6. CGPA is normalised to a 4.0 scale (`cgpa × 4 / scale`); percentage can
be derived from CGPA (`cgpa / scale × 100`). Skill comparison uses the catalog's
case-insensitive aliases (`js` = JavaScript, `node` = Node.js).

Every result carries the official `source_url`, `source_checked_on`, the final
provider-authority disclaimer, and per-rule reasons.

---

## 6. Matching logic

Default weights (configurable per request):

| Factor | Weight |
| --- | --- |
| Education | 0.30 |
| Academic record | 0.25 |
| Field of interest | 0.20 |
| Skills | 0.15 |
| Geography | 0.10 |

Factors are computed only when the opportunity states the requirement **and**
the student supplied the matching detail. The score is the weighted average
over the factors that could be scored, so the remaining weights are
renormalised:

```
relevance = Σ(weight × factor_score) / Σ(weight) × 100
```

Factor scores:

- **Education**: `1.0` when the student's rank meets the minimum; otherwise
  `max(0, 1 − 0.35 × gap)`.
- **Academic**: average of the CGPA and percentage ratios; a met threshold
  scores `1.0`, otherwise `value / minimum`.
- **Field of interest**: `0.7 × token_coverage + 0.3 × tfidf_cosine` when text
  similarity is enabled; token coverage alone otherwise. Coverage is the share
  of the student's interest terms that appear in the listing.
- **Skills**: matched required skills ÷ required skills.
- **Geography**: eligible district match `1.0`, district outside the list `0.0`,
  eligible province `0.85`/`0.2`, national scope `0.7`, international `0.4`,
  published scope match `0.85`, unclear scope `0.35`, location-only `0.5`.

Pipeline:

1. Evaluate mandatory eligibility separately.
2. Exclude `NOT_ELIGIBLE` unless `include_ineligible` is true.
3. Score and rank: eligibility order first (`ELIGIBLE`, then
   `POTENTIALLY_ELIGIBLE`, `NEEDS_MORE_INFORMATION`, `NOT_ELIGIBLE`), then
   relevance descending, then id.
4. Report `matched_factors`, `missing_requirements`, missing profile fields and
   a plain-language explanation.

The engine does not train a model and does not predict selection. TF-IDF is an
optional similarity aid, not an AI decision-maker.

---

## 7. Checklist logic

- Only the provider's published `opportunity_documents` become items;
  `mandatory` maps to required/optional. Raah-E-Youth Portal never invents a mandatory
  document.
- Duplicate document names are collapsed case-insensitively.
- Guidance is attached for common documents (transcript, degree/enrolment,
  domicile, CNIC, CV, recommendation letter, personal statement, income proof,
  medical certificate).
- Notes are added when a conditional document exists, when eligibility mentions
  a CNIC/domicile that the published document list omits, or when the student's
  profile lacks a required domicile/CNIC.
- Completion counts **required** documents only:
  `percentage = completed_required / total_required × 100` with statuses
  `COMPLETE`, `PARTIAL`, `NOT_STARTED`, `NO_PUBLISHED_REQUIREMENTS`.
- Tasks come from the published application procedure (at most 10), plus
  clearly labelled general preparation steps and a deadline task.
- Deadline metadata: `deadline`, `opens_at`, `days_remaining`, `is_expired`,
  `is_open`.
- Optional persistence posts the generated items to
  `POST /student/applications/:id/checklist` using the student's token.
  Persistence failure is reported in `persistence.error` without losing the
  checklist.

---

## 8. Skill-gap logic

- Skills are canonicalised through the catalog aliases before comparison.
- `coverage_percentage = matched / required × 100` (`null` when no required
  skills were supplied).
- Missing skills are ordered by the provider's listing, then prioritized:
  - `+2` among the first two requirements
  - `+2` when the skill is a prerequisite of another missing skill
  - `+1` for catalog `importance: core`
  - `+2` when the skill belongs to the requested career field
  - score ≥ 4 → `High`, ≥ 1 → `Medium`, otherwise `Low`
- Missing prerequisites that are not themselves requirements are added so the
  learning order is actionable (JavaScript before React, for example).
- At most 10 recommendations, each with curated documentation/course resources
  and a reason.
- The disclaimer states that coverage is keyword overlap, **not** a probability
  of employment, admission or selection.

---

## 9. Express integration

- Browser → `POST /api/intelligence/...` → Python. Only students may call it.
- Express validates the request shape (counts, ids, field lengths), sets
  `X-Service-Key`, enforces an 8-second timeout and maps upstream failures to
  `INTELLIGENCE_UNAVAILABLE`, `INTELLIGENCE_TIMEOUT`, or
  `INTELLIGENCE_INVALID_RESPONSE`.
- With `opportunityId` or `loadFromBackend`, Python reads opportunities from
  Express with a least-privilege service account. A `403`/`401` from the service
  is treated as a server misconfiguration (`502`), never shown to students.
- With `persistApplicationId`, the student's Bearer token is forwarded to
  Express so application ownership is enforced where the data lives.
- The Python service binds `127.0.0.1` by default; CORS is an explicit
  allowlist and `*` is rejected at startup. Production startup is refused
  without `INTELLIGENCE_API_KEY`; module routes then require `X-Service-Key`
  while `/health` stays open for local probes.

Setup for the service account is in
[API_DOCUMENTATION.md](file:///S:/Raahnumah/docs/API_DOCUMENTATION.md) §9.2.

Feedback analysis (`POST /api/v1/feedback/analyze`) is admin-only at the Express
edge (`GET /api/admin/feedback/analysis`). Express sends only anonymous
ratings, feature, free text and dates — no ids or contact details. Python
additionally strips email addresses and phone-number-like sequences before
analysis.

---

## 10. Feedback analysis (Module 8A)

`POST /api/v1/feedback/analyze` accepts `{ "feedback": [ { "overallRating": 4,
"mostUsefulFeature": "...", "mainDifficulty": "...", "suggestions": "...",
"createdAt": "YYYY-MM-DD" } ] }` and returns the standard envelope.

| Behaviour | Detail |
| --- | --- |
| Sample < 5 | `reliability: "insufficient_sample"`, `suggestion_themes: []`, original comments plus deterministic term frequencies |
| Sample ≥ 5 | `reliability: "descriptive_only"`; TF-IDF + agglomerative clustering groups suggestions into up to 4 themes (keywords + examples) |
| Frequency terms | `CountVectorizer` unigrams/bigrams; on hosts where scikit-learn's compiled extensions are blocked, a cached `Counter` fallback produces unigram/bigram counts |
| Satisfaction | Mean, 1–5 distribution and monthly trend (descriptive only) |
| Identifiers | Emails and phone-number-like strings are removed before vectorising or returning text |
| Disclaimer | Every result carries a fixed statement that the pilot is not statistically significant and must not be generalised |

The scikit-learn probe imports the estimators themselves (not just the package)
and is cached, because some managed Windows hosts allow `import sklearn` while
blocking compiled modules. A blocked backend degrades to frequencies and the
original comments; the response remains valid.

---

## 11. Limitations and intended use

- Eligibility is an advisory comparison against **published** criteria. The
  provider remains the final authority.
- The engines cannot compensate for incomplete or outdated listings; unknown
  criteria are reported, not guessed.
- Relevance scores measure profile–listing similarity; they are not
  probabilities and must not be presented to students as chances of selection.
- The catalog covers common technology, data, design and business skills. An
  uncatalogued skill still appears in the gap analysis but has no curated
  resource until it is added to `app/resources/skills_catalog.json`.
- Feedback themes from a small voluntary pilot are exploratory. They are
  labelled `descriptive_only`/`insufficient_sample` and never carry significance
  claims or selection predictions.
