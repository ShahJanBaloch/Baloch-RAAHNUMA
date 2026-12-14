# Feedback & Product Validation Report — Raah-E-Youth Portal (Module 7A)

**Date:** 28 November 2026
**Instrument:** Student feedback form → `POST /api/feedback` → MySQL `feedback_submissions` → admin analytics → optional Python text analysis
**Data read from:** Live MySQL database `baloch_raahnumah` at the time of writing
**Report scope:** What the feedback pipeline actually contains today, what it does **not** yet tell us, and the study protocol required to obtain real student evidence

> **Honesty statement.** Every number in this report was read from the database or produced by an executed request. There is currently **no genuine student feedback**: all 15 stored submissions were created by the QA session's automated suites and controlled test scripts on 28 November 2026. They demonstrate that the pipeline works. They are **not** product findings and must not be presented as user research.

---

## 1. Status at a glance

| Item | Status |
| --- | --- |
| Feedback form (UI) | Implemented and tested end-to-end |
| Authenticated + anonymous submission | Both work; anonymous rows store `student_id = NULL` |
| Validation (ratings 1–5, text limits) | Enforced server-side; invalid ratings rejected with 422 |
| Admin aggregate analytics | Live from MySQL |
| Admin protected access | Student and anonymous sessions receive 403 |
| Python text analysis (Module 8A) | Working when scikit-learn loads; explicit fallback otherwise |
| Genuine student participants | **0** |
| QA/test submissions in database | **15** (non-representative, excluded from findings) |
| Usability study (15–30 students) | **Not yet conducted** — protocol in §7 |

## 2. Data provenance

All 15 rows were written between **08:49 and 09:21 UTC on 28 November 2026**, i.e. during this QA session. Sources:

- the backend API/security suite (`backend/tests/api.smoke.mjs`) which submits valid and invalid feedback;
- the live browser journey (`frontend/scripts/e2e-live.mjs`) which submits once through the student UI;
- controlled manual API checks made during the QA session.

A separate five-response payload was also sent directly to the Python analysis
endpoint to exercise the clustering path; that check verified behaviour, not
student opinion.

None of these rows came from a recruited student, a usability session, or any real user of the product. The database cannot distinguish test data from real data by itself, so **before any real study the table should be reset** (see §10).

## 3. The instrument

The form collects, per Module 7A:

| Field | Type | Validation |
| --- | --- | --- |
| Overall satisfaction | 1–5 integer | required, 1–5 |
| Ease of finding opportunities | 1–5 integer | required, 1–5 |
| Ease of understanding eligibility | 1–5 integer | required, 1–5 |
| Usefulness of the application checklist | 1–5 integer | required, 1–5 |
| Most useful feature | enumerated choice | 2–120 chars |
| Main difficulty | free text | optional, ≤ 1000 chars |
| Suggestions | free text | optional, ≤ 1000 chars |

Privacy controls in place:

- participation is voluntary and every question can be skipped except the ratings;
- the form tells students not to enter name, CNIC, or phone number;
- the database stores no name, email, or contact field — only an optional foreign key to the account, which is set to `NULL` if the student deletes their account;
- admin reads and the Python payload never expose `student_id` (see `backend/src/services/feedbackService.js:6` and the `mapRow`/`getAnalysisPayload` helpers);
- the Python service receives only ratings, the feature choice, free text, and a date — no identifiers.

## 4. Aggregate results currently stored (pipeline verification, not findings)

The admin summary (`GET /api/admin/feedback`) computes these values from the 15 QA rows:

| Metric | Value |
| --- | --- |
| Submissions | 15 |
| Average satisfaction | 4.6 / 5 |
| Average “ease of finding” | 4.4 / 5 |
| Average “eligibility clarity” | 3.6 / 5 |
| Average “checklist usefulness” | 4.0 / 5 |
| Satisfaction distribution | 5★ = 9, 4★ = 6, 3★/2★/1★ = 0 |
| Most useful feature | Eligibility checker (6) and Application checklist (6) tie; Finding opportunities (3) |
| Rows with a difficulty comment | 15 |
| Rows with a suggestion comment | 12 |
| Student-linked vs anonymous | 9 linked, 6 anonymous |

**Interpretation:** none. The sample is 15 scripted submissions from the build team, the ratings are the form defaults plus deliberately varied test values, and the comments are QA-authored. Reporting “82% very satisfied” from this data would be false. What the numbers *do* prove is that aggregation, distribution, averaging, feature counts, and the anonymous/linked split all compute correctly from real database rows.

The live five-row text check returned two TF-IDF theme groups, confirming the Module 8A clustering path executes; this is a functional check, not an insight about students.

## 5. Python analysis behaviour (Module 8A)

`GET /api/admin/feedback/analysis` forwards the text fields to the FastAPI service (`/api/v1/feedback/analyze`). Observed behaviour:

- **Fewer than 5 responses:** returns descriptive-only output — average and distribution of satisfaction plus simple frequency counts of terms — and explicitly says the sample is too small for theme grouping. It does not cluster and does not imply significance.
- **5 or more responses:** TF-IDF + hierarchical clustering groups suggestions into at most four themes, each with member phrases and counts.
- **scikit-learn unavailable or blocked:** the service falls back to deterministic term counting and adds a note that automated theme grouping is unavailable, so the admin UI still shows original comments and frequencies.
- **Identifiers:** email addresses and phone-like digit strings are stripped from all text before analysis.

No claim of statistical significance is made anywhere in the output, and none should be added later without a properly sized, representative sample.

## 6. What can and cannot be concluded now

| Question | Can we answer it? | Why |
| --- | --- | --- |
| Does the feedback form submit and persist? | Yes | Executed via UI and API; rows present in MySQL |
| Do admin aggregates compute correctly? | Yes | Values reconcile with a direct SQL query |
| Can students read only their own feedback? | Yes | `/api/feedback/my` requires a student session |
| Is feedback free of stored identity? | Yes | Schema and query projections confirmed |
| Is Raah-E-Youth Portal easy to use for Balochistan students? | **No** | No student has used it yet |
| Which feature is most valuable to students? | **No** | QA rows only |
| Are eligibility explanations clear to real students? | **No** | QA rows only |
| Is satisfaction above target? | **No** | No genuine data |

## 7. Planned usability study (not yet executed)

This section is a **protocol**, not a result. Nothing here has been run.

### 7.1 Participants

- Target **15–30 students** from the intended audience (Balochistan youth seeking scholarships, government jobs, and training).
- Mix of education levels and districts; aim for a spread rather than a convenience sample of one campus.
- Recruitment through partner colleges/universities or student groups; participation voluntary; no incentive that could coerce participation.

### 7.2 Session protocol (~35–45 minutes, moderated)

1. **Consent and briefing** (5 min): explain purpose, voluntary nature, right to stop, and that no CNIC/phone/name is collected. Record only a participant code.
2. **Observed tasks** (20 min), think-aloud:
   - find a scholarship matching a given profile;
   - check eligibility for a specific listing and explain the result in their own words;
   - save a listing and start an application;
   - open and complete one checklist item;
   - review the skill-gap screen.
3. **Post-task feedback** (10 min): the in-app feedback form, plus 3–4 open questions on confusion points.
4. **Debrief** (5 min).

### 7.3 Metrics

| Metric | How measured | Planned target (to validate, not assumed) |
| --- | --- | --- |
| Time to find a relevant opportunity | Stopwatch per task | Median ≤ 3 minutes |
| Eligibility understanding | Participant explains the result unaided | ≥ 80% correct explanation |
| Checklist task completion | Item completed without help | ≥ 80% unaided |
| Satisfaction | In-app “overall” rating | Mean ≥ 4.0 / 5 |
| Ease of finding | In-app rating | Mean ≥ 4.0 / 5 |
| Eligibility clarity | In-app rating | Mean ≥ 4.0 / 5 |
| Top difficulty | Coded free-text themes | Identify top 3 themes |
| Task success | Completed / attempted | ≥ 85% across tasks |

These targets are **planned acceptance criteria**, not observed outcomes. They will be revised after the pilot if the tasks themselves prove confusing.

### 7.4 Analysis plan

- Descriptives only: counts, means, distributions, and frequency-ranked themes.
- With n ≤ 30, no inferential statistics and no significance claims; report confidence intervals only if the sample and design justify them, and say so explicitly.
- Free text is coded by theme; quotes are reported without any identifier.
- Separate findings (what participants did/said) from targets (what we hoped), exactly as this report does.

### 7.5 Planned targets vs actual findings

| Dimension | Planned target | Actual finding today |
| --- | --- | --- |
| Participants | 15–30 students | 0 students (15 QA submissions) |
| Median time to find opportunity | ≤ 3 min | Not measured |
| Eligibility understanding | ≥ 80% correct | Not measured |
| Checklist completion unaided | ≥ 80% | Not measured |
| Mean overall satisfaction | ≥ 4.0 / 5 | Not measurable (QA data only) |
| Eligibility clarity rating | ≥ 4.0 / 5 | Not measurable (QA data only) |
| Top difficulties | Identify top 3 | Not measurable (QA data only) |

## 8. Limitations

- No genuine users; every conclusion about usability or satisfaction is still open.
- QA rows are scripted and use default/varied ratings, so even the aggregate means are not meaningful.
- The Python module’s availability depends on the host’s ability to load scikit-learn; on hosts where it is blocked, only frequency output is produced.
- Comments are free text and may still contain accidental identifiers despite validation and stripping; the study briefing must reinforce this.
- The table currently mixes QA and any future real data; it must be reset before the study.

## 9. Reproducing the pipeline check

```bash
# Submit (anonymous)
curl -s -X POST http://localhost:5000/api/feedback \
  -H "Content-Type: application/json" \
  -d '{"overallRating":4,"findingEase":4,"eligibilityClarity":4,"checklistUsefulness":4,"mostUsefulFeature":"Eligibility checker"}'

# Admin aggregate (requires an admin bearer token)
curl -s http://localhost:5000/api/admin/feedback -H "Authorization: Bearer <admin-token>"

# Optional Python text analysis (admin token)
curl -s http://localhost:5000/api/admin/feedback/analysis -H "Authorization: Bearer <admin-token>"
```

## 10. Before the real study

1. Reset or archive QA rows: `DELETE FROM feedback_submissions;` (destructive — run deliberately, never automatically).
2. Recruit 15–30 students per §7.1 and run the moderated protocol.
3. Export the aggregate from `/api/admin/feedback` and the analysis from `/api/admin/feedback/analysis`.
4. Write the findings report using §7.4 rules: descriptives only, findings separated from targets, no significance claims at this sample size.

## 11. File and endpoint map

| Concern | Location |
| --- | --- |
| Student form | `frontend/src/pages/student/Feedback.jsx` |
| Admin view | `frontend/src/pages/admin/Feedback.jsx` |
| Routes | `backend/src/routes/feedback.routes.js`, `backend/src/routes/admin.routes.js` |
| Controller | `backend/src/controllers/feedbackController.js` |
| Aggregation / privacy projection | `backend/src/services/feedbackService.js` |
| Validation | `backend/src/validators/feedback.validators.js` |
| Schema | `backend/database/migrations/004_module7a_feedback.sql` |
| Python analysis | `intelligence/app/engines/feedback_analysis.py` |
| Tests | `backend/tests/api.smoke.mjs`, `intelligence/tests/test_feedback_analysis.py`, `frontend/scripts/e2e-live.mjs` |
| API reference | `docs/API_DOCUMENTATION.md` §4.8 |
| Schema reference | `docs/DATABASE_SCHEMA.md` §5.12 |
