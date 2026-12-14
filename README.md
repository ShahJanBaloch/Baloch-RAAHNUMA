# Raah-E-Youth Portal

Opportunity discovery platform for Balochistan youth: verified scholarships,
government jobs, internships and training, with eligibility checking, application
checklists, skill-gap guidance and admin verification tools.

## Stack

| Layer | Technology | Local port |
| --- | --- | --- |
| Frontend | React 19 + Vite 8 + Tailwind + Chart.js | 5101 |
| API | Express 4 + JWT + Zod | 5000 |
| Database | MySQL 8 (`mysql2/promise`) | 3306 |
| Intelligence | FastAPI + scikit-learn | 8001 (loopback) |

The browser only talks to Express. Express reads MySQL and proxies authenticated
student requests to the internal Python service; Python receives no database
credentials.

## Repository layout

```
frontend/       React app, API service layer, headless browser test scripts
backend/        Express API, SQL schema/seed/migrations, API test suite
intelligence/   FastAPI engines: eligibility, matching, checklist, skill gap, NLP
research/       Researched, source-verified opportunity dataset
docs/           Integration, testing, feedback, API, schema and verification docs
```

## Quick start

Prerequisites: Node 20+, Python 3.11+, MySQL 8.

```bash
# 1. API and database
cd backend
cp .env.example .env              # set DB_*, JWT_SECRET, CORS_ORIGIN
npm install
npm run db:init
npm start                         # http://localhost:5000

# 2. Intelligence service (new terminal)
cd intelligence
python -m venv .venv && source .venv/Scripts/activate
pip install -r requirements.txt
cp .env.example .env
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001

# 3. Frontend (new terminal)
cd frontend
npm install
cp .env.example .env              # VITE_USE_MOCK=false
npm run dev -- --port 5101
```

Startup order: MySQL → Python → Express → React.

Demo accounts (seeded, development only):
`student@raahnumah.pk / student123` and `admin@raahnumah.pk / admin123`.

Detailed setup, environment variables and production notes live in
[`backend/README.md`](backend/README.md) and [`intelligence/README.md`](intelligence/README.md).

## Tests

```bash
cd backend      && npm run test:api
cd intelligence && python -m pytest
cd frontend     && npm run build
cd frontend     && node scripts/e2e-live.mjs    # requires all services running
```

Latest executed results: backend 70/70, Python 85/85, live E2E 53/53, production
build passing. Evidence and per-case results: [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md).

## Documentation

- [`docs/INTEGRATION_REPORT.md`](docs/INTEGRATION_REPORT.md) — full-stack architecture, API map, workflows, run instructions
- [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md) — executed test cases, bugs found and fixed, limitations
- [`docs/FEEDBACK_REPORT.md`](docs/FEEDBACK_REPORT.md) — feedback data status, privacy controls, planned usability study
- [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md) — every endpoint with request/response examples
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) — tables, constraints, migrations, seed data
- [`docs/INTELLIGENCE_SERVICE.md`](docs/INTELLIGENCE_SERVICE.md) — engine rules, scoring and feedback analysis
- [`docs/OPPORTUNITY_VERIFICATION.md`](docs/OPPORTUNITY_VERIFICATION.md) — source verification methodology
- [`docs/AIVEN_MYSQL_INTEGRATION.md`](docs/AIVEN_MYSQL_INTEGRATION.md) — managed MySQL over TLS (implemented, not verified against a live Aiven instance)

## Security posture

bcrypt password hashing, database-backed role checks on every request, Zod
validation, parameterized SQL, auth rate limiting, CORS allowlist, centralized
error handling and no database/secret leakage to clients. `.env` files and CA
certificates are git-ignored. See `backend/README.md` §6.

## Known limitations

No live Aiven verification; scikit-learn availability is host-dependent (the NLP
module degrades to frequency counts); in-process rate limiting; no email/SMS
delivery; client-side logout with stateless JWT; Chromium-only E2E; feedback
currently contains QA data only, so no student findings exist yet.
