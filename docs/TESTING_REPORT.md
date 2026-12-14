# Testing Report — Raah-E-Youth Portal (Module 6A)

**Date:** 28 November 2026
**Tester:** QA automation pass executed on the local development stack
**Environment:** Windows 10/11 x64, Node v24.22.1, Python 3.14.4, MySQL 8 on `127.0.0.1:3306`, Chrome headless
**Services under test:** React/Vite `http://localhost:5101` → Express `http://localhost:5000` → MySQL → FastAPI `http://127.0.0.1:8001`
**Data source:** Live MySQL database (`baloch_raahnumah`), seeded with 24+ published listings; **`VITE_USE_MOCK=false`**

> Every result below was produced by executing the listed command or browser flow in this session. Nothing in this report is inferred from reading code.

## 1. Summary

| Suite | Command | Result |
| --- | --- | --- |
| Frontend production build | `npm run build` (in `frontend/`) | **Pass** — 156 modules transformed, built in 0.74 s |
| Backend API + security suite | `npm run test:api` (in `backend/`) | **70 / 70 pass** |
| Python engine + API suite | `python -m pytest -o addopts="" -q -p no:warnings` (in `intelligence/`) | **85 / 85 pass** (14.0 s) |
| Live browser end-to-end journey | `node scripts/e2e-live.mjs` (in `frontend/`) | **53 / 53 checks pass** |
| Database constraint checks | inline Node script against the pool | **Pass** (rollback, FK SET NULL, date strings) |
| Browser console/runtime errors during E2E | captured via CDP | **None** |

No failing test remains in the committed suites.

## 2. What was executed

### 2.1 Services

```bash
# Terminal 1 — intelligence
cd S:/Raahnumah/intelligence
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001

# Terminal 2 — API
cd S:/Raahnumah/backend
npm start

# Terminal 3 — frontend
cd S:/Raahnumah/frontend
npm run dev -- --port 5101
```

Health probes returned `200` with `database.status: "up"` from Express and
`backend_configured: false` from Python (expected locally: Express always sends
the opportunity inline, so the optional service account is unused).

### 2.2 Test data hygiene

The automated suites create their own records with timestamped emails
(`smoke.*@example.com`, `live.*@example.com`) and delete temporary listings
they create. Feedback submitted by suites is QA data, not student research
data; see `FEEDBACK_REPORT.md`.

---

## 3. Frontend test cases

Executed through real UI interactions in headless Chrome against the live API.

| ID | Test case | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| FE-01 | Landing page `/` | Hero heading renders | “Turning talent into…” rendered | Pass |
| FE-02 | Registration validation | Empty submit is blocked with field errors | Four field errors shown, no request sent | Pass |
| FE-03 | Registration (valid) | Account is created in MySQL and student lands on dashboard | `POST /api/auth/register` 201, redirect to `/student`, user row created | Pass |
| FE-04 | Profile update | City, education, experience and skills persist | `PUT /api/student/profile` 200, “Profile saved” | Pass |
| FE-05 | Explore catalogue | Published listings load from MySQL | ≥10 cards rendered | Pass |
| FE-06 | Search | “BEEF” narrows the catalogue | 24+ cards → 4 cards | Pass |
| FE-07 | Open details | Card opens `/student/opportunity/:id` | Detail loaded with Apply/Save/Eligibility controls | Pass |
| FE-08 | Save listing | Bookmark persists | Button changes to “Saved”; `/student/saved` lists the item | Pass |
| FE-09 | Apply | Application is created once and checklist link appears | `POST /api/student/applications` success; “Open application checklist” link with app id | Pass |
| FE-10 | Eligibility result | Per-rule explanations render | ≥3 rule rows with MATCHED/FAILED/MISSING INFORMATION labels, `Required:` text and disclaimer | Pass |
| FE-11 | Checklist generation | Engine/application documents render as checkboxes | Items rendered; first toggle changed progress 0% → 25% and persisted | Pass |
| FE-12 | Skill gap | Coverage, matched/missing split and learning plan render | Coverage figure, “Skills to consider building”, “Prioritised learning plan” | Pass |
| FE-13 | Dashboard recommendations | Ranked matches show relevance separate from eligibility | “Relevance NN%” plus eligibility status rendered | Pass |
| FE-14 | Feedback form | Submission reaches the API and confirms | `POST /api/feedback` 201, “your feedback was recorded” | Pass |
| FE-15 | Role protection | Student cannot open `/admin` | Redirected to `/student` | Pass |
| FE-16 | Invalid/expired JWT | 401 clears the session and returns to login | Redirected to `/login`; `token` and `user` removed from storage | Pass |
| FE-17 | Admin login | Seeded admin reaches the console | `/admin`, “Admin dashboard” with live statistics | Pass |
| FE-18 | Admin feedback | Aggregate cards render from MySQL | Submissions, average satisfaction, most useful feature, eligibility clarity | Pass |
| FE-19 | Admin analytics | Analytics page loads | “Platform analytics” | Pass |
| FE-20 | Mobile layout | 390×844 dashboard + off-canvas sidebar | Dashboard rendered; menu opened with left edge at 0 and body scroll locked | Pass |
| FE-21 | Console health | No uncaught errors | None captured across the journey | Pass |

The production build also succeeded, so every edited import/route is valid for
deployment (`dist/assets/index-*.js`, 661.8 kB / 187.8 kB gzip).

## 4. Backend API test cases

`backend/tests/api.smoke.mjs` spawns its own server on port 5099 (and short-lived
instances on 5101/5102 for isolation tests) and asserts real HTTP responses and
database effects.

### 4.1 Coverage by area (all executed)

| Area | Representative cases | Result |
| --- | --- | --- |
| Health & listings | health, published-only listing, search, category/district/education/deadline/featured filters, sorting, detail, draft hidden | 8/8 pass |
| Authentication | register, duplicate email, client-supplied admin role rejected, body validation, login, wrong password, `/auth/me`, password change + revert, missing/invalid token | 10/10 pass |
| Student APIs | profile read/update, skills patch, dashboard, settings round-trip, applications list/create/get, checklist get/save, status restrictions, cross-student isolation, saved toggle/clear, notifications, legacy eligibility and skill gap | 17/17 pass |
| Admin APIs | admin login, dashboard, students, applications with joins, pipeline status, draft visibility, opportunity create/publish/update/delete, validation, role enforcement, verification workflow and validation, cleanup | 18/18 pass |
| Feedback (7A) | anonymous submit, rating validation, own list, auth requirement, admin-only analytics, Python analysis | 6/6 pass |
| Intelligence proxy (5A) | eligibility rules, matching from MySQL, skill gap, checklist generation, anonymous/admin rejection, outage 503 | 7/7 pass |
| Security | SQL injection in search and login, CORS allow/deny, no SQL leakage, rate limiting | 4/4 pass |

### 4.2 Selected expected vs actual

| ID | Test case | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| BE-01 | `POST /api/auth/register` with `role:"admin"` | Role ignored/forced to student | Account created as student; admin escalation rejected | Pass |
| BE-02 | Duplicate registration | 409-style controlled error | Rejected with validation/business error, no SQL text | Pass |
| BE-03 | Student calls `/api/admin/dashboard` | 403 | 403 `FORBIDDEN` | Pass |
| BE-04 | Duplicate application | Second create returns the existing application | `alreadyApplied` behaviour, no duplicate row | Pass |
| BE-05 | Student submits another student’s application for review | Blocked | Ownership check rejects | Pass |
| BE-06 | `POST /api/feedback` anonymous | 201; no identity fields | 201, response contains no `studentId`/email | Pass |
| BE-07 | Rating `0` | 422 `VALIDATION_ERROR` | 422 with field error | Pass |
| BE-08 | `GET /api/admin/feedback` as student | 403 | 403 | Pass |
| BE-09 | Admin analytics | Totals/averages, no emails | `total`, `averageSatisfaction`, `analysisReady`; no `@` in payload | Pass |
| BE-10 | `GET /api/admin/feedback/analysis` | Python summary with disclaimer | `sample_size ≥ 2`, reliability label, non-significance disclaimer | Pass |
| BE-11 | Intelligence eligibility | Rule-by-rule statuses | ≥3 rules, every rule has `reason`, counts present | Pass |
| BE-12 | Intelligence matching | ≥20 published listings evaluated; scores 0–100 | Recommendations with score/status/explanation | Pass |
| BE-13 | Intelligence skill gap | Missing skills + resources | Java/SQL missing; 2 recommendations with resources | Pass |
| BE-14 | Intelligence checklist | Tasks + required docs + guidance | 3+ tasks and 3 required docs for listing 27 | Pass |
| BE-15 | Intelligence outage | Controlled 503, no internal host leak | 503 `INTELLIGENCE_UNAVAILABLE`; no `127.0.0.1:9` in body | Pass |
| BE-16 | Search `' OR 1=1 --` | Empty/safe result set | 200, zero listings | Pass |
| BE-17 | Login with SQL payload | Rejected without SQL details | 422; no `sql` in body | Pass |
| BE-18 | CORS `http://localhost:5101` | Allowed | `access-control-allow-origin: http://localhost:5101` | Pass |
| BE-19 | CORS `http://evil.example` | Denied | 403 `CORS_ORIGIN_DENIED`, header absent | Pass |
| BE-20 | Auth rate limit (`max=2`) | Third attempt throttled | 401, 401, 429 `RATE_LIMITED` | Pass |

## 5. Database test cases

Run directly against the configured pool (`dateStrings: true`).

| ID | Test case | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| DB-01 | Insert + retrieve registration/application/feedback | Rows readable through the API | Rows persisted and returned by the corresponding endpoints | Pass |
| DB-02 | Duplicate email | Rejected by unique constraint/service | API rejects; no second row | Pass |
| DB-03 | Persistence across API restarts | Data survives | Suites restarted Express several times; earlier feedback/applications remained | Pass |
| DB-04 | Transaction rollback | Insert is reverted when the work throws | Forced exception → `0` rows for the probe | Pass |
| DB-05 | Feedback FK on user delete | `student_id` becomes `NULL` | `SET NULL` verified after deleting a probe user | Pass |
| DB-06 | Rating CHECK constraints | Out-of-range values rejected | API 422; DB constraints present for all four ratings | Pass |
| DB-07 | Date serialization | `DATE` columns returned as `YYYY-MM-DD` strings | `deadline` values were strings, not JS `Date` | Pass |
| DB-08 | Feedback schema | Columns/indexes/FK as documented | `student_id` nullable, 4 TINYINT ratings, FK `SET NULL` | Pass |

**Aiven for MySQL was not tested** because its credentials/CA are not available
in this environment. `docs/AIVEN_MYSQL_INTEGRATION.md` documents the intended
TLS procedure; the connection code path is unchanged from the earlier module
that targeted it.

## 6. Python intelligence test cases

`intelligence/tests` (pytest). 85 tests passed, including 8 new feedback tests.

| ID | Test case | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| PY-01 | Eligibility: CGPA/education/district/skills/ineligible | Correct statuses and reasons | Existing suite passes | Pass |
| PY-02 | Eligibility missing information | Missing fields reported, not guessed | `MISSING_INFORMATION` with `missing_field` | Pass |
| PY-03 | Matching weights and explanations | Deterministic scores and factor reasons | Suite passes | Pass |
| PY-04 | Skill gap aliases/coverage/resources | Case-insensitive aliases, curated resources | Suite passes | Pass |
| PY-05 | Checklist required vs optional | Separate lists, ordered tasks, guidance | Suite passes | Pass |
| PY-06 | Feedback: empty sample | `sample_size 0`, no themes, honest summary | Pass | Pass |
| PY-07 | Feedback: <5 responses | No clustering; originals + frequency terms | 3-response case returned frequencies and originals | Pass |
| PY-08 | Feedback: identifier stripping | Emails/phones removed | `a@b.com` and `+92 300…` absent from text/terms | Pass |
| PY-09 | Feedback: ≥5 responses | Themes when sklearn usable; graceful fallback otherwise | Live probe grouped 5 responses into 2 themes | Pass |
| PY-10 | Feedback: disclaimer | Fixed non-significance wording | Present on every result | Pass |
| PY-11 | API envelope + service key | Feedback route registered and gated | `/api/v1/feedback/analyze` included; 401 without key | Pass |

## 7. Bugs found and fixed

| # | Severity | Bug | Evidence | Fix | Verified by |
| --- | --- | --- | --- | --- | --- |
| 1 | **Critical** | `USE_MOCK` was inverted (`… !== 'true'`), so the frontend silently used `localStorage` mock data even with `VITE_USE_MOCK=false`. Registration “succeeded” without creating a MySQL user; admin feedback/analytics pages had no mock implementation and failed. | E2E run 1: 23 failures; DB query for `live.*@example.com` returned zero rows despite a successful registration | `src/services/api.js`: `USE_MOCK = String(import.meta.env.VITE_USE_MOCK ?? 'false') === 'true'` | E2E run 3: 53/53 pass; registered user present in MySQL |
| 2 | **Critical** | Python service crashed on startup because `feedback_analysis.py` imported scikit-learn at module import; the host’s Application Control policy blocked a compiled sklearn DLL (`_libsvm_sparse`). | `uvicorn` exited with `ImportError: DLL load failed` | Lazy, cached estimator probe; frequency-count fallback when sklearn is unavailable | `/health` 200; pytest 85 pass; small-sample endpoint returns frequencies |
| 3 | **High** | Theme clustering failed on the installed scikit-learn because `AgglomerativeClustering` rejects sparse input (`Sparse data was passed for X`). Themes were always empty for ≥5 responses. | pytest failure with the exact sklearn `TypeError` | Densify the TF-IDF matrix (`.toarray()`) before clustering; broaden failure handling | 5-response live call returned 2 themes; PY-09 passes |
| 4 | **High** | Admin source verification called the generic opportunity `PATCH`, but zod stripped the unknown `sourceVerified` key, so verification silently did nothing. | Found during 5A wiring; request body reduced to `{}` | Dedicated `PATCH /opportunities/:id/verification` + `opportunityService.verifyListing()` used by Verify Sources | Backend verification tests (6) pass |
| 5 | **Low** | Login page claimed demo data is stored “in your browser”, which is wrong in live mode. | Copy inspection while testing E2E | Copy now switches on `USE_MOCK` | Build passes; E2E login unaffected |

## 8. Test-only corrections (not product bugs)

These were wrong assumptions in the new tests and were corrected so the suites
assert the real contract:

- The checklist test used listing 21, which has no published documents or
  procedure, so only two general tasks are correct. Switched to listing 27
  (3 required documents) and asserted ≥3 tasks.
- Admin feedback card labels are uppercased by CSS, so `innerText` reports
  `SUBMISSIONS`; the assertion is now case-insensitive.
- The mobile check ran while an admin session was active, so `/student`
  correctly redirected to `/admin`; the mobile block now runs before the role
  switch.
- Student Explore does not mirror the search term into the URL (only the public
  page does); the assertion now measures the result count.

## 9. Remaining limitations

1. **Aiven MySQL not exercised** — credentials/CA unavailable. Local MySQL 8
   passed the same schema, constraint and persistence checks.
2. **Browser coverage** is Chromium headless only. No Safari/Firefox run was
   performed.
3. **Accessibility** was checked only indirectly (aria labels used by the mobile
   test, semantic headings). No screen-reader audit or automated axe scan was run.
4. **Load/performance testing** was not executed; the largest observed request
   (matching across 24+ listings) completed comfortably within the 8 s proxy
   timeout.
5. **scikit-learn availability is host-dependent.** On this machine it became
   usable during the session, but the fallback path is the safety net; thematic
   grouping is explicitly optional.
6. **Email/SMS delivery** is out of scope; reminders remain database rows.
7. **Feedback findings** are not product validation: the database currently
   contains QA-generated submissions only. See `FEEDBACK_REPORT.md`.
