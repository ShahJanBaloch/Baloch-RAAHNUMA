# Full-Stack Integration Report — RAAHNUMA / Raah-e-Baloch (Module 5A)

**Date:** 28 November 2026 · re-verified **30 November 2026** after the Raah-e-Baloch rename and the registration/CORS fix
**Scope:** Connect the existing React app, Express API, MySQL 8 database, and FastAPI intelligence service — without rebuilding any module.
**Environment verified:** Windows 10/11 x64, Node v24.22.1, Python 3.14.4, MySQL 8 on `127.0.0.1:3306`, Chrome (CDP)
**Live endpoints:** React `http://localhost:5101` or `http://localhost:5102` (Vite fallback) → Express `http://localhost:5000` → MySQL → FastAPI `http://127.0.0.1:8001`
**Mock mode:** disabled (`VITE_USE_MOCK=false`) for every result in this report

> Results below come from executed commands and browser runs recorded in `docs/TESTING_REPORT.md`. Nothing was inferred from reading code alone.

## 1. Result

| Area | Status |
| --- | --- |
| Frontend ↔ Express (auth, profile, catalog, saved, applications, admin) | Connected and exercised end-to-end |
| Express ↔ MySQL (pool, migrations, seed, parameterized queries) | Connected; constraints and persistence verified |
| Express ↔ FastAPI (eligibility, matching, checklist, skill gap, feedback analysis) | Connected through a student-gated proxy |
| React ↔ engine results (per-rule explanations, relevance, checklist, skill gaps) | Connected through the service layer |
| Feedback (Module 7A) and Python analysis (Module 8A) | Connected and verified |
| Residual mocks reachable in live mode | None — `USE_MOCK=false` routes every service call through Axios |

## 2. Architecture

```
┌────────────────────┐   /api (Vite dev proxy)   ┌─────────────────────┐
│ React + Vite :5101 │ ────────────────────────> │ Express API :5000   │
│ service layer      │   Bearer JWT              │ JWT + DB role gate  │
└────────────────────┘                           └──────┬───────┬──────┘
                                                        │       │
                                             mysql2 pool│       │ HTTP + X-Service-Key
                                                        ▼       ▼
                                                ┌──────────┐  ┌────────────────────┐
                                                │ MySQL 8  │  │ FastAPI :8001      │
                                                │ 18 tables│  │ eligibility,       │
                                                └──────────┘  │ matching, checklist│
                                                              │ skill gap, NLP     │
                                                              └────────────────────┘
```

Key boundary decision: **the Python service never touches MySQL and never receives
database credentials.** The browser sends only an `opportunityId`; Express loads
the published row from MySQL, converts it with `toEngineOpportunity`, and forwards
the engine-shaped object. This keeps the intelligence service stateless and keeps
all authorization in one place.

## 3. How the integration works

### 3.1 One switch, no drift

`frontend/src/services/api.js` exposes `USE_MOCK`, read once from `VITE_USE_MOCK`
and compared with `=== 'true'`. In live mode every service method goes through the
shared Axios client (`baseURL` = `VITE_API_URL` or `/api`), which:

- attaches `Authorization: Bearer <token>` from the stored session;
- unwraps the `{ success, message, data }` envelope via `live()` so components see plain data;
- on `401`, clears the session and notifies the app (`__sessionExpired`) so the router returns to `/login`;
- normalizes errors into an `Error` with `status` and a safe message.

### 3.2 Roles come from the database

`authenticate` verifies the JWT, then re-reads `users.role` and `users.is_active`
on every request. A forged token claim or body field cannot grant admin. Student
routes use `requireStudent`, admin routes use `requireAdmin`; the intelligence
proxy applies `authenticate` + `requireStudent` to the whole router.

### 3.3 Engine boundary

| Browser sends | Express does | Python receives |
| --- | --- | --- |
| `{ opportunityId, student }` | Loads published opportunity, converts to engine shape | Full opportunity + student |
| `{ student, loadFromBackend: true, limit }` | Loads up to 100 published listings, sets `loadFromBackend: false` | Opportunity array |
| `{ studentSkills, requiredSkills, preferredCareerField }` | Passthrough | Skill-gap request |
| `{ opportunityId, student, completedItems, persistApplicationId }` | Enriches opportunity, forwards the student's own Bearer token for optional persistence | Checklist request |

The proxy rejects anonymous and admin callers with `401`/`403`, validates every
body with zod, and maps an unreachable Python service to a clean `503` rather than
leaking connection details (verified by pointing `INTELLIGENCE_URL` at a dead port).

### 3.4 Intelligence envelope and error handling

FastAPI accepts camelCase request bodies (Pydantic v2 aliases), responds with
snake_case data inside the same `{ success, message, data }` envelope, and requires
`X-Service-Key` when `INTELLIGENCE_API_KEY` is set. CORS is an explicit origin
allowlist — never `*`. The Express client enforces a timeout and maps transport
failures to `503`.

## 4. API integration map

Frontend route → service method → Express endpoint → downstream.

### 4.1 Authentication and account

| UI route | Service | Express endpoint | Storage |
| --- | --- | --- | --- |
| `/register` | `authService.register` | `POST /api/auth/register` | `users` (bcrypt hash) |
| `/login` | `authService.login` | `POST /api/auth/login` | `users`, JWT issued |
| app boot | `authService.me` | `GET /api/auth/me` | `users` (revalidates role) |
| `/student/settings` | `authService.changePassword`, `authService.deleteAccount` | `POST /api/auth/change-password`, `POST /api/auth/delete-account` | `users` |
| sign out | `authService.logout` | `POST /api/auth/logout` | client session cleared |

### 4.2 Catalogue and opportunities

| UI route | Service | Express endpoint | Storage |
| --- | --- | --- | --- |
| `/`, `/opportunities`, `/student/explore` | `opportunityService.list` | `GET /api/opportunities?category=&search=&status=` | `opportunities`, sources |
| `/opportunity/:id`, `/student/opportunity/:id` | `opportunityService.getById` | `GET /api/opportunities/:id` | `opportunities` |
| `/sources` | `opportunityService.getSources` | `GET /api/sources` | `opportunity_sources` |
| admin add/edit | `opportunityService.create/update` | `POST/PUT /api/opportunities` | `opportunities` |
| admin verify | `opportunityService.verifyListing` | `PATCH /api/opportunities/:id/verification` | `opportunity_verifications` |
| admin delete | `opportunityService.remove` | `DELETE /api/opportunities/:id` | `opportunities` |

### 4.3 Student workspace

| UI route | Service | Express endpoint | Storage |
| --- | --- | --- | --- |
| `/student` | `studentService.getDashboard` | `GET /api/student/dashboard` | profile + applications + recommendations |
| `/student/profile` | `studentService.getProfile/updateProfile` | `GET/PUT /api/student/profile` | `student_profiles` |
| `/student/explore` | `opportunityService.list` | `GET /api/opportunities` | `opportunities` |
| `/student/saved` | `studentService.getSaved/toggleSaved` | `GET /api/student/saved`, `POST /api/student/saved/:id/toggle` | `saved_opportunities` |
| `/student/applications` | `studentService.getApplications/createApplication` | `GET/POST /api/student/applications` | `applications` |
| `/student/notifications` | `studentService.getNotifications` | `GET /api/student/notifications` (+ read endpoints) | `notifications` |
| `/student/settings` | `studentService.getSettings/saveSettings` | `GET/PUT /api/student/settings` | `users`, `student_profiles` |

### 4.4 Intelligence-backed features

| UI route | Service method | Express endpoint | Python endpoint |
| --- | --- | --- | --- |
| `/student/eligibility/:id` | `intelligenceService.checkEligibility` | `POST /api/intelligence/eligibility/check` | `POST /api/v1/eligibility/check` |
| `/student` recommendations | `intelligenceService.recommend` | `POST /api/intelligence/matching/recommend` | `POST /api/v1/matching/recommend` |
| `/student/checklist/:id` | `intelligenceService.generateChecklist` | `POST /api/intelligence/checklist/generate` | `POST /api/v1/checklist/generate` |
| checklist toggle | `studentService.saveChecklistProgress` | `POST /api/student/applications/:id/checklist` | — (persisted by Express) |
| `/student/skill-gap` | `intelligenceService.analyzeSkills` | `POST /api/intelligence/skills/analyze` | `POST /api/v1/skills/analyze` |

### 4.5 Admin and feedback

| UI route | Service | Express endpoint |
| --- | --- | --- |
| `/admin` | `adminService.getDashboard` | `GET /api/admin/dashboard` |
| `/admin/students` | `adminService.getStudents` | `GET /api/admin/students` |
| `/admin/analytics` | `adminService.getApplications`, exports | `GET /api/admin/applications`, `PATCH /api/admin/applications/:id/status` |
| `/student/feedback` | `feedbackService.submit` | `POST /api/feedback` (anonymous allowed) |
| feedback history | `feedbackService.mine` | `GET /api/feedback/my` (student only) |
| `/admin/feedback` | `adminService.getFeedback` | `GET /api/admin/feedback` (admin only) |
| `/admin/feedback` (analysis) | `adminService.getFeedbackAnalysis` | `GET /api/admin/feedback/analysis` → `POST /api/v1/feedback/analyze` |

## 5. Workflows

1. **Sign up / sign in.** Register validates input, hashes with bcrypt, inserts the user, and issues a JWT. Every later request revalidates the role against `users`. Invalid or expired tokens trigger one 401, the client clears storage, and the visitor is sent to `/login`.
2. **Discover opportunities.** The catalogue reads published rows from MySQL. Search and category filters are validated query parameters (parameterized SQL), reflected in the URL on the public page, and return the `EmptyState` component when nothing matches.
3. **Inspect and save.** Detail pages load by id (`404` for unknown ids). Saving toggles a row in `saved_opportunities`; the saved page reflects it immediately.
4. **Apply.** Creating an application checks for duplicates, stores it, and returns the new id; the UI then links to the checklist.
5. **Check eligibility.** The browser sends `{ opportunityId, student }`; Express loads and converts the listing; Python evaluates each rule to `matched` / `failed` / `missing_information` with explanations and a separate match score. The UI shows per-rule rows plus a disclaimer.
6. **Generate and persist a checklist.** Python returns document and task items; when the caller is a student with an application, Express persists progress under `application_documents` / checklist storage. Toggling an item updates progress and survives reload.
7. **Recommendations.** The dashboard asks for six recommendations with `loadFromBackend: true`; Express supplies published listings and Python returns relevance 0–100 ranked matches. Eligibility status is shown separately from relevance.
8. **Skill gap.** Student and required skills are sent to Python, which returns coverage, matched/missing lists, and a prioritized learning plan; the UI renders all three.
9. **Admin operations.** Admins create, edit, and delete listings; verification is a dedicated endpoint so the verified flag and log entry cannot be silently dropped by a generic update; analytics and pipeline status changes read/write MySQL.
10. **Feedback.** Students or anonymous visitors submit ratings and comments with no stored identity. Admins read aggregates; an optional Python call groups free-text themes, degrading to frequency counts when the sample is small or scikit-learn is unavailable.

## 6. Student journey evidence

The live E2E run (`frontend/scripts/e2e-live.mjs`, headless Chrome over CDP) executed
**53 checks, all passing**, against the real stack:

registration and validation → profile update → explore catalogue → search “BEEF”
(24+ → 4 cards) → open detail → save → apply → checklist link → saved page →
eligibility with per-rule explanations → checklist toggle (0% → 25%, persisted) →
skill gap (coverage, missing skills, plan) → dashboard recommendations with
`Relevance NN%` → feedback submission → student blocked from `/admin` → invalid JWT
clears the session and returns to login → admin login → admin dashboard → admin
feedback → admin analytics → mobile 390×844 sidebar open/close with scroll lock.

Supporting suites: frontend build passes (156 modules), backend API/security suite
**70/70**, Python engine/API suite **85/85**. Details and per-case expected/actual
results are in `docs/TESTING_REPORT.md`.

## 7. Run instructions

Prerequisites: Node 20+ (verified on 24.22.1), Python 3.11+ (verified on 3.14.4),
MySQL 8 with a least-privilege database user.

```bash
# 1) Database — create schema, demo users, and seed data
cd S:/Raahnumah/backend
cp .env.example .env          # fill DB_*, JWT_SECRET, CORS_ORIGIN
npm install
npm run db:init               # schema + seed (demo passwords hashed at runtime)
# later sessions: npm run db:seed only if you need to reset demo data

# 2) Intelligence service
cd S:/Raahnumah/intelligence
python -m venv .venv && source .venv/Scripts/activate   # Git Bash on Windows
pip install -r requirements.txt
cp .env.example .env          # optional INTELLIGENCE_API_KEY
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001

# 3) API
cd S:/Raahnumah/backend
npm start                     # http://localhost:5000/api/health

# 4) Frontend
cd S:/Raahnumah/frontend
npm install
# .env: VITE_USE_MOCK=false   (VITE_API_URL optional; defaults to /api via the Vite proxy)
npm run dev -- --port 5101
```

Startup order: MySQL → Python → Express → React. Stop the Python service to see
the app’s graceful `503` on intelligence features; the rest of the app keeps working.

Vite is configured for port 5101 with `strictPort: false`, so when 5101 is occupied
it binds **5102**. Both ports are in the default `CORS_ORIGIN` allowlist; add any
other port you use to `backend/.env` before starting Express.

**Demo accounts** (seeded, change before any real deployment):
`student@raahnumah.pk / student123` and `admin@raahnumah.pk / admin123`.
The login page’s “Student demo” and “Admin demo” buttons fill these in.

### Verification commands

```bash
cd S:/Raahnumah/backend      && npm run test:api
cd S:/Raahnumah/backend      && npm run test:e2e   # Module 5A journey; needs Express + Python running
cd S:/Raahnumah/intelligence && python -m pytest -o addopts="" -q -p no:warnings
cd S:/Raahnumah/frontend     && npm run build
cd S:/Raahnumah/frontend     && node scripts/e2e-live.mjs   # requires all three services
```

`npm run test:e2e` (`backend/tests/module5a.e2e.mjs`) runs the 38-check Module 5A
journey against the API and prints PASS/FAIL per step. It creates one timestamped
student account and one temporary listing, which it deletes before exiting; set
`E2E_BASE` to target another API instance (e.g. `E2E_BASE=http://localhost:5100/api`).

`node scripts/e2e-live.mjs` starts headless Chrome on port 9224 (path configured at
the top of the script) and uses timestamped test accounts, so it can be re-run
without cleaning the database. The older route smoke script is `npm run test:smoke`.

## 8. Defects fixed during integration

| # | Severity | Defect | Resolution |
| --- | --- | --- | --- |
| 1 | Critical | `USE_MOCK` was inverted, so the “live” app silently read localStorage and never wrote users to MySQL | Compare the env string with `=== 'true'`; verified by SQL count and a green E2E run |
| 2 | Critical | Importing scikit-learn at module load crashed FastAPI on hosts where compiled DLLs are blocked | Lazy, cached estimator probe with a deterministic frequency fallback |
| 3 | High | Hierarchical clustering rejected sparse TF-IDF input | Pass a dense matrix; live five-response check produced two themes |
| 4 | High | Admin verification fields were stripped by the generic update validator | Dedicated `PATCH /opportunities/:id/verification` endpoint and schema |
| 5 | Critical | Registration failed with “Origin `http://localhost:5102` is not allowed” whenever Vite fell back from 5101 | `CORS_ORIGIN` now lists 5101 **and** 5102; preflight 204 and register 201 verified from 5102 |
| 6 | High | Checklist persistence returned HTTP 500: `httpx.Client()` crashed parsing the system `NO_PROXY` value `[::1]` | `trust_env=False` on the backend client (it only calls the local Express API) |
| 7 | Medium | Checklist page showed “could not be saved” for listings that publish no documents — a normal state presented as an error | Only surface the persistence error when the listing has published documents |
| 8 | Low | `POST /api/auth/logout` returned 400 because the client sent a JSON `null` body (rejected by strict body parsing) | Client sends no body; route uses `optionalAuthenticate`, so logout is idempotent |

No known open defect remains in the tested flows.

## 9. Limitations and unresolved risks

- **Aiven for MySQL was not exercised** because its credentials and CA are unavailable here; the TLS path is implemented and documented in `docs/AIVEN_MYSQL_INTEGRATION.md`, but it is unverified against a live Aiven instance.
- **scikit-learn availability is host-dependent.** Where the platform blocks its native libraries, the Python service runs in frequency-only mode; theme grouping is unavailable but never silently misreported.
- **Rate limiting is in-process.** The auth limiter protects a single API instance; a multi-instance deployment needs a shared store.
- **No email or SMS delivery.** Notifications are stored in MySQL and surfaced in-app only.
- **Logout is client-side.** The stateless JWT remains valid until it expires; there is no server-side revocation list.
- **Browser coverage is Chromium only.** The E2E runner assumes Chrome at its default Windows install path, so it must be adjusted on other hosts. Firefox and WebKit were not executed, and no automated accessibility (axe) audit or load test was run.
- **Feedback contains QA data only**, so no product conclusion can be drawn from it; see `docs/FEEDBACK_REPORT.md`.
- **Verification is manual.** Listings are only marked verified through a human-run admin action; seed data is explicitly flagged `is_demo = 1`.

## 10. Re-verification — 30 November 2026

After the Raah-e-Baloch rename, the CORS allowlist change, and the defects above
were fixed, the whole Module 5A journey was re-run against the live stack
(MySQL → FastAPI 8001 → Express 5000 → React 5102).

**API journey: 38/38 checks passed** (`backend/tests/module5a.e2e.mjs`):

- auth: register (201), duplicate email (409), invalid payload (422 + field details),
  wrong password (401), login, `/auth/me` role, missing token 401, invalid token 401,
  **expired token 401** (JWT signed with a past `exp`);
- profile: read, update education/skills, values persisted;
- catalogue: list (32 published, `X-Total-Count`), search, category filter, detail
  with `sourceUrl` / `verificationStatus` / `sourceCheckedOn`;
- eligibility: Express → FastAPI, status + **rule-by-rule results** (4 rules with
  matched/missing reasons);
- matching: ranked `relevance_score` + `eligibility_status` + explanation per
  recommendation, kept distinct;
- checklist: generated by Python (1 published document, 4 tasks), **persisted through
  Express** (`persistence.saved=true`), read back from MySQL, completion toggled and
  progress recalculated;
- skill gap: missing skills (Python, SQL, Docker) and ranked learning resources;
- dashboards: student counts from MySQL; admin dashboard/students/applications and
  sources read from real rows (23 students, 16 applications, 22 sources);
- permissions: student blocked from `/admin/*` (403), admin blocked from
  `/student/*` (403);
- admin CRUD: create draft (201) → hidden from students (404) → publish → visible →
  update → delete → gone (404);
- resilience: with `INTELLIGENCE_URL` pointed at a dead port, eligibility and
  matching return **503 `INTELLIGENCE_UNAVAILABLE`** with a safe message; invalid
  JSON bodies return 400 `INVALID_JSON`.

**UI journey at `http://localhost:5102`** (demo student, live APIs):

- dashboard renders live recommendations (matching 200) and application stats;
- `/student/eligibility/25` renders per-rule rows (“Potentially eligible”, MATCHED /
  MISSING INFORMATION / NOT APPLICABLE with reasons and required values);
- `/student/skill-gap` renders coverage plus two charts from the live analysis of 32
  opportunities / 50 skills;
- `/student/checklist/5010` renders 4/4 required documents and 100% progress from
  MySQL;
- browser console: no errors; all XHR calls 200.

## 11. Reference

- API reference: `docs/API_DOCUMENTATION.md`
- Schema: `docs/DATABASE_SCHEMA.md`
- Intelligence service: `docs/INTELLIGENCE_SERVICE.md`
- Verification methodology: `docs/OPPORTUNITY_VERIFICATION.md`
- Managed MySQL/TLS deployment: `docs/AIVEN_MYSQL_INTEGRATION.md`
- Test evidence: `docs/TESTING_REPORT.md`
- Feedback status and study protocol: `docs/FEEDBACK_REPORT.md`
