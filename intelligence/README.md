# Raah-E-Youth Portal Intelligence Service

FastAPI service for eligibility, matching, application checklists, skill-gap
analysis and anonymous feedback analysis. It is **internal-only**: browsers call
the Express proxy (`/api/intelligence/*` for students, `/api/admin/feedback/analysis`
for admins), and Express forwards to this service over loopback.

For the rule logic and formulas, read [../docs/INTELLIGENCE_SERVICE.md](file:///S:/Raahnumah/docs/INTELLIGENCE_SERVICE.md).

## Requirements

- Python 3.11+ (tested on 3.14)
- Node.js 20+ for the Express backend
- MySQL 8 already initialised with `npm run db:init`

## 1. Install and configure

```bash
cd S:/Raahnumah/intelligence
python -m venv .venv
source .venv/Scripts/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

Edit `.env`:

```ini
INTELLIGENCE_ENV=development
INTELLIGENCE_HOST=127.0.0.1
INTELLIGENCE_PORT=8001
INTELLIGENCE_CORS_ORIGINS=http://localhost:5173,http://localhost:5101

# Shared secret for Express -> Python. Leave blank for local development.
INTELLIGENCE_API_KEY=

# Service account used only for opportunity reads (optional for inline requests).
RAAHNUMA_BACKEND_URL=http://localhost:5000/api
RAAHNUMA_SERVICE_EMAIL=intelligence@raahnumah.pk
RAAHNUMA_SERVICE_PASSWORD=change-me
```

The service account is needed only when Python is called **directly** with
`opportunityId` or `loadFromBackend: true`. In the integrated app, Express loads
the listing from MySQL and sends the full opportunity, so no service account is
required. Create one with the bcrypt helper shown in
[../docs/API_DOCUMENTATION.md](file:///S:/Raahnumah/docs/API_DOCUMENTATION.md) §9.2.

On Windows use `python -m pip`; a bare `pip.exe` may be blocked by Application
Control. If FastAPI fails to import because a DLL (`ujson`) is blocked, run
`python -m pip uninstall -y ujson`.

## 2. Run both services

Terminal 1 — Python:

```bash
cd S:/Raahnumah/intelligence
source .venv/Scripts/activate
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Terminal 2 — Express:

```bash
cd S:/Raahnumah/backend
# add to .env:
#   INTELLIGENCE_URL=http://127.0.0.1:8001
#   INTELLIGENCE_API_KEY=        (match the Python value)
npm start
```

Checks:

```bash
curl -s http://127.0.0.1:8001/health
curl -s http://localhost:5000/api/health
```

Swagger UI: `http://127.0.0.1:8001/docs`.

## 3. Direct endpoints

All module routes return `{ success, message, data }`. When
`INTELLIGENCE_API_KEY` is set, send `X-Service-Key: <value>`; `/health` remains
open.

| Method | Path |
| --- | --- |
| GET | `/health` |
| POST | `/api/v1/eligibility/check` |
| POST | `/api/v1/eligibility/batch` |
| POST | `/api/v1/matching/recommend` |
| POST | `/api/v1/checklist/generate` |
| POST | `/api/v1/skills/analyze` |
| POST | `/api/v1/feedback/analyze` |

### Eligibility

```bash
curl -s -X POST http://127.0.0.1:8001/api/v1/eligibility/check \
  -H "Content-Type: application/json" \
  -H "X-Service-Key: $INTELLIGENCE_API_KEY" \
  -d '{
    "student": {
      "educationLevel": "Bachelor", "cgpa": 3.5, "age": 22,
      "district": "Quetta", "skills": ["JavaScript", "SQL"]
    },
    "opportunity": {
      "id": 7, "title": "Software Engineering Internship",
      "educationLevel": "Bachelor", "minCgpa": 3.0,
      "requiredSkills": ["JavaScript"],
      "sourceUrl": "https://example.edu.pk/internship",
      "sourceCheckedOn": "2026-11-20",
      "verificationStatus": "verified"
    }
  }'
```

### Matching

```bash
curl -s -X POST http://127.0.0.1:8001/api/v1/matching/recommend \
  -H "Content-Type: application/json" \
  -d '{
    "student": {
      "educationLevel": "Bachelor", "cgpa": 3.5, "district": "Quetta",
      "skills": ["JavaScript", "SQL"], "interests": ["software development"]
    },
    "opportunities": [{
      "id": 7, "title": "Software Engineering Internship",
      "description": "Web development with JavaScript and SQL.",
      "educationLevel": "Bachelor", "minCgpa": 3.0,
      "requiredSkills": ["JavaScript", "SQL"]
    }]
  }'
```

Use `"loadFromBackend": true` instead of inline opportunities to score every
published listing (requires the service account).

### Checklist

```bash
curl -s -X POST http://127.0.0.1:8001/api/v1/checklist/generate \
  -H "Content-Type: application/json" \
  -d '{
    "opportunity": {
      "id": 7,
      "requiredDocuments": [
        {"name": "Academic transcript", "mandatory": true},
        {"name": "CV", "mandatory": false}
      ],
      "deadline": "2030-01-31"
    },
    "completedItems": ["Academic transcript"]
  }'
```

Add `"persistApplicationId": 42` and an `Authorization: Bearer <student token>`
header to save the checklist through Express.

### Skill gap

```bash
curl -s -X POST http://127.0.0.1:8001/api/v1/skills/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "studentSkills": ["HTML", "CSS", "JavaScript", "Python"],
    "requiredSkills": ["JavaScript", "React", "Node.js", "SQL", "Git"],
    "preferredCareerField": "Web Development"
  }'
```

### Feedback analysis

Express forwards only de-identified text and ratings (no ids or emails):

```bash
curl -s -X POST http://127.0.0.1:8001/api/v1/feedback/analyze \
  -H "Content-Type: application/json" \
  -H "X-Service-Key: $INTELLIGENCE_API_KEY" \
  -d '{
    "feedback": [
      {"overallRating": 4, "mostUsefulFeature": "Eligibility checker",
       "mainDifficulty": "Hard to filter by district",
       "suggestions": "Add district filters", "createdAt": "2026-11-20"},
      {"overallRating": 5, "mostUsefulFeature": "Application checklist",
       "mainDifficulty": "Checklist is long",
       "suggestions": "Show checklist progress", "createdAt": "2026-11-21"}
    ]
  }'
```

The response contains `sample_size`, `average_satisfaction`,
`satisfaction_distribution`, `satisfaction_trend`, `frequent_terms`,
`suggestion_themes`, `original_difficulties`, `original_suggestions`,
`reliability` and a mandatory `disclaimer`.

Behaviour:

- **< 5 responses:** `reliability = "insufficient_sample"`; no clustering; the
  caller receives original comments and frequency counts only.
- **≥ 5 responses:** TF-IDF + hierarchical clustering groups suggestions into up
  to four `suggestion_themes` (`reliability = "descriptive_only"`).
- **scikit-learn unavailable or blocked:** the service falls back to deterministic
  term counting and reports that automated theme grouping is unavailable.
- Email addresses and phone-like digit strings are stripped before analysis.
- The disclaimer states the result is **not statistically significant** and must
  not be generalised from a small pilot.

## 4. Student-facing proxy

Students authenticate against Express and never call Python directly:

```bash
TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student@raahnumah.pk","password":"student123"}' | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).data.token")

curl -s -X POST http://localhost:5000/api/intelligence/skills/analyze \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"studentSkills":["JavaScript"],"requiredSkills":["JavaScript","React","SQL"]}'
```

Proxy routes: `/api/intelligence/{eligibility/check,eligibility/batch,matching/recommend,checklist/generate,skills/analyze}`.

Admins reach feedback analysis through Express at
`GET /api/admin/feedback/analysis`; the browser never calls
`/api/v1/feedback/analyze` directly.

## 5. Tests

```bash
cd S:/Raahnumah/intelligence
python -m pytest -q
```

**85 tests** cover every engine, the outcome matrix, unknown vs not-applicable
rules, weight renormalisation, checklist completion and persistence validation,
skill priority ordering, feedback analysis (empty/small/5+ samples, identifier
stripping, satisfaction trend, disclaimer, API envelope), envelopes, CORS, route
registration and service-key enforcement. No database or network is required.

If the host blocks scikit-learn's native libraries, the tests that assert
clustering automatically accept the documented frequency-only fallback; the rest
still run. A slower first run is normal while the capability probe is cached.

Regression-check the Express side after route changes:

```bash
cd S:/Raahnumah/backend
npm run test:api
```

## 6. Security notes

- Bind `127.0.0.1` (default). Do not expose the Python port publicly.
- Set `INTELLIGENCE_API_KEY` in both services outside local development. Startup fails when `INTELLIGENCE_ENV=production` and no key is set.
- CORS is an explicit allowlist; `*` is rejected at startup.
- Service accounts use least privilege and are re-checked against MySQL on every
  request (roles are never read from tokens).
- Checklist persistence uses the student's own token, so application ownership
  is enforced by Express.
- Errors never include database details, internal URLs, tokens or stack traces.
- `.env` files are git-ignored; never commit secrets or CA certificates.
