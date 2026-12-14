# Raah-E-Youth Portal REST API — Reference

Version `1.0.0` · Express 4 · MySQL 8 · JWT + bcrypt

Base URL (development): `http://localhost:5000/api`
Frontend dev origin: `http://localhost:5101` (configured by `CORS_ORIGIN`)

All endpoints below are relative to the base URL. Every response is JSON (`Content-Type: application/json`).

---

## 1. Response format

Every successful response uses one envelope:

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": {}
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `success` | boolean | Always `true` on 2xx responses |
| `message` | string | Human-readable result. Routers that need something specific (login, create, delete) set their own; otherwise the default is `"Operation successful."`, or `"Resource created successfully."` for HTTP 201 |
| `data` | any | The endpoint payload: object, array, or `{ "ok": true }` for deletes |

Paginated collections put metadata in headers, not in `data` (see §7):

```
X-Total-Count: 24
X-Page: 1
X-Page-Size: 100
```

Every failure response uses one error envelope:

```json
{
  "success": false,
  "message": "A Bearer token is required to access this resource.",
  "error": {
    "code": "UNAUTHORIZED",
    "message": "A Bearer token is required to access this resource."
  }
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `success` | boolean | Always `false` |
| `message` | string | Same text as `error.message`, for clients that want a flat message |
| `error.code` | string | Stable machine-readable code (see §6) |
| `error.message` | string | Safe, user-facing text. Never contains SQL, stack traces, or secrets |
| `error.details` | array | Optional. Present on `422 VALIDATION_ERROR` (`[{ field, message }]`) and some checklist/source errors |
| `error.stack` | string | Development/test only, and only on 5xx |

**Contract stability:** the `error` object is the same shape the React client already reads. The `success` and top-level `message` fields are additive. The success envelope was added in this revision; §8 shows the one-line client unwrap that preserves every existing page contract.

---

## 2. Authentication and roles

Authentication is a JWT Bearer token:

```
Authorization: Bearer <token>
```

- Tokens are signed with `JWT_SECRET` (HS256), expire after `JWT_EXPIRES_IN` (default `7d`), issuer `raahnumah-api`, audience `raahnumah-web`.
- The token carries only the user ID (`sub`). **The role is re-read from `users.role` on every request**, so a token cannot be used to escalate privileges.
- Disabled accounts (`is_active = 0`) are rejected with `403 ACCOUNT_DISABLED`, even with a valid token.
- Missing, malformed, or expired tokens produce `401 UNAUTHORIZED`.

Roles:

| Role | Access |
| --- | --- |
| anonymous | Public reads: health, opportunities (published only), sources |
| `student` | Own profile, skills, settings, dashboard, applications, checklists, saved list, notifications, eligibility, skill gap |
| `admin` | Opportunity CRUD, source verification, and all `/admin` reporting endpoints. Admins also see draft/archived opportunities in the shared listing |
| system (no login) | Python intelligence service: calls Express with its own service account (`RAAHNUMA_SERVICE_EMAIL/PASSWORD`) for opportunity reads and checklist persistence (see §9) |

Login is required for `GET /auth/me`, `POST /auth/change-password`, and `POST /auth/logout`, but those three accept either role.

Rate limiting: `POST /auth/register`, `POST /auth/login`, and `POST /auth/change-password` are limited to `AUTH_RATE_LIMIT_MAX` requests per `AUTH_RATE_LIMIT_WINDOW_MINUTES` per IP (default **20 per 15 minutes**). Exceeding it returns `429 RATE_LIMITED`.

---

## 3. Endpoint index

| # | Method | Path | Auth | Role |
| --- | --- | --- | --- | --- |
| 1 | GET | `/health` | — | — |
| 2 | GET | `/` (server root, no `/api` prefix) | — | — |
| 3 | POST | `/auth/register` | — (rate-limited) | — |
| 4 | POST | `/auth/login` | — (rate-limited) | — |
| 5 | GET | `/auth/me` | Bearer | any |
| 6 | POST | `/auth/change-password` | Bearer (rate-limited) | any |
| 7 | POST | `/auth/logout` | Bearer | any |
| 8 | GET | `/opportunities` | optional | public / admin extras |
| 9 | GET | `/opportunities/:id` | optional | public / admin extras |
| 10 | POST | `/opportunities` | Bearer | admin |
| 11 | PUT | `/opportunities/:id` | Bearer | admin |
| 12 | PATCH | `/opportunities/:id/status` | Bearer | admin |
| 13 | PATCH | `/opportunities/:id/verification` | Bearer | admin |
| 14 | DELETE | `/opportunities/:id` | Bearer | admin |
| 15 | GET | `/sources` | — | — |
| 16 | PATCH | `/sources/:id` | Bearer | admin |
| 17 | GET | `/student/profile` | Bearer | student |
| 18 | PUT | `/student/profile` | Bearer | student |
| 19 | PATCH | `/student/skills` | Bearer | student |
| 20 | GET | `/student/dashboard` | Bearer | student |
| 21 | GET | `/student/applications` | Bearer | student |
| 22 | POST | `/student/applications` | Bearer | student |
| 23 | GET | `/student/applications/:id` | Bearer | student |
| 24 | PATCH | `/student/applications/:id` | Bearer | student |
| 25 | GET | `/student/applications/:id/checklist` | Bearer | student |
| 26 | POST | `/student/applications/:id/checklist` | Bearer | student |
| 27 | GET | `/student/saved` | Bearer | student |
| 28 | POST | `/student/saved/:id/toggle` | Bearer | student |
| 29 | DELETE | `/student/saved` | Bearer | student |
| 30 | GET | `/student/notifications` | Bearer | student |
| 31 | POST | `/student/notifications/read-all` | Bearer | student |
| 32 | PATCH | `/student/notifications/:id` | Bearer | student |
| 33 | GET | `/student/settings` | Bearer | student |
| 34 | PUT | `/student/settings` | Bearer | student |
| 35 | POST | `/student/eligibility` | Bearer | student |
| 36 | GET | `/student/skill-gap` | Bearer | student |
| 37 | GET | `/admin/dashboard` | Bearer | admin |
| 38 | GET | `/admin/students` | Bearer | admin |
| 39 | GET | `/admin/applications` | Bearer | admin |
| 40 | PATCH | `/admin/applications/:id` | Bearer | admin |
| 41 | POST | `/intelligence/eligibility/check` | Bearer | student |
| 42 | POST | `/intelligence/eligibility/batch` | Bearer | student |
| 43 | POST | `/intelligence/matching/recommend` | Bearer | student |
| 44 | POST | `/intelligence/checklist/generate` | Bearer | student |
| 45 | POST | `/intelligence/skills/analyze` | Bearer | student |
| 46 | POST | `/feedback` | optional | public (anonymous accepted) |
| 47 | GET | `/feedback/my` | Bearer | student |
| 48 | GET | `/admin/feedback` | Bearer | admin |
| 49 | GET | `/admin/feedback/analysis` | Bearer | admin |

Path `:id` is always an integer path parameter. `:id` on `/sources/:id` is the source slug (`njp`, `hec`, …).

---

## 4. Endpoint reference

### 4.1 Health and service metadata

#### `GET /health`

Public. Verifies the MySQL pool with `SELECT 1` and reports round-trip latency.

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": {
    "status": "ok",
    "service": "raahnumah-api",
    "timestamp": "2026-11-27T20:39:04.303Z",
    "database": { "status": "up", "latencyMs": 4 }
  }
}
```

If the database is unreachable the endpoint returns `503` with a generic error;
driver details stay in the server logs.

```json
{
  "success": false,
  "message": "Database is unavailable.",
  "error": {
    "code": "DATABASE_UNAVAILABLE",
    "message": "The database health check failed. Try again shortly."
  }
}
```

#### `GET /` (server root)

Public. `GET http://localhost:5000/` — not under `/api`.

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": { "name": "Raah-E-Youth Portal API", "version": "1.0.0", "health": "/api/health" }
}
```

---

### 4.2 Authentication

#### `POST /auth/register`

Public, rate-limited. Always creates a `student`. A `role` field is optional but only the literal `"student"` is accepted; `"admin"` yields `422 VALIDATION_ERROR`.

Body:

| Field | Type | Rules |
| --- | --- | --- |
| `name` | string | 2–120 chars, trimmed |
| `email` | string | valid email, max 191, lower-cased |
| `password` | string | 8–72 chars |
| `role` | string | optional, must be `"student"` |

```json
{ "name": "Ayesha Khan", "email": "ayesha@example.com", "password": "StudentPass123!" }
```

Response `201`:

```json
{
  "success": true,
  "message": "Account created successfully.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": 7, "name": "Ayesha Khan", "email": "ayesha@example.com", "role": "student" }
  }
}
```

Side effects: creates a default `student_profiles` row (Quetta/Quetta/Intermediate) and a welcome notification.

Errors: `409 EMAIL_IN_USE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`.

#### `POST /auth/login`

Public, rate-limited.

```json
{ "email": "student@raahnumah.pk", "password": "student123" }
```

Response `200`:

```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": 1, "name": "Ayesha Khan", "email": "student@raahnumah.pk", "role": "student" }
  }
}
```

Errors: `401 INVALID_CREDENTIALS` (same message whether the email or password is wrong), `403 ACCOUNT_DISABLED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`. Successful logins update `last_login_at`.

#### `GET /auth/me`

Bearer, any role. Returns the database record for the token subject.

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": {
    "id": 1,
    "name": "Ayesha Khan",
    "email": "student@raahnumah.pk",
    "role": "student",
    "createdAt": "2026-11-28 01:25:45",
    "lastLoginAt": "2026-11-28 01:39:02"
  }
}
```

#### `POST /auth/change-password`

Bearer, rate-limited. Both roles.

```json
{ "currentPassword": "student123", "newPassword": "NewPass123!" }
```

Response `200`:

```json
{ "success": true, "message": "Password updated successfully.", "data": { "ok": true } }
```

Errors: `400 INVALID_PASSWORD`, `422 VALIDATION_ERROR` (new password must differ, 8–72 chars).

#### `POST /auth/logout`

Bearer. JWTs are stateless; the client discards the token. This endpoint exists so the frontend has one place to call and to acknowledge the request.

```json
{ "success": true, "message": "Signed out successfully.", "data": { "ok": true } }
```

---

### 4.3 Opportunities

#### `GET /opportunities`

Public. Sending an admin Bearer token includes draft and archived rows; anonymous/student requests always return `status = "published"` only. Invalid or expired tokens on this route are treated as anonymous (they are not rejected).

Query parameters:

| Parameter | Type | Default | Notes |
| --- | --- | --- | --- |
| `search` | string (≤100) | — | Matches title, organization, description, location, district, skills, tags |
| `category` | enum | — | `Scholarship`, `Internship`, `Fellowship`, `Training`, `Job`, `Competition` |
| `district` | string (≤120) | — | Exact match, e.g. `Quetta` |
| `education` | enum | — | `Matric`, `Intermediate`, `Bachelor`, `Master`, `Any` |
| `deadline` | enum | — | `upcoming`, `expired`, `none` |
| `deadlineBefore` | `YYYY-MM-DD` | — | `deadline <= value` |
| `deadlineAfter` | `YYYY-MM-DD` | — | `deadline >= value` |
| `featured` | boolean | — | `true` / `false` |
| `verificationStatus` | enum | — | `unverified`, `pending_review`, `verified`, `rejected`, `expired` (Module 4A research state) |
| `status` | enum | — | `published`, `draft`, `archived`, `all`. Any value other than `published` (and `all`) requires admin (`403 FORBIDDEN_ROLE`) |
| `sort` | enum | `relevance` | `relevance`, `deadline`, `newest`, `title`, `category` |
| `page` | integer ≥1 | `1` | |
| `limit` | integer 1–100 | `100` | |

Response `200` — `data` is an array; pagination headers accompany it:

```
X-Total-Count: 24
X-Page: 1
X-Page-Size: 2
```

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": [
    {
      "id": 16,
      "title": "Software Engineering Internship",
      "organization": "Rozee.pk listed technology firms",
      "description": "Paid software engineering internships with Pakistani technology companies, including remote options. Shortlist roles on Rozee.pk and apply with your GitHub profile.",
      "category": "Internship",
      "location": "Lahore / Remote",
      "district": "Lahore",
      "geographicScope": "Pakistan",
      "education": "Bachelor",
      "educationLevel": "Bachelor",
      "minExperienceYears": 0,
      "deadline": "2026-12-31",
      "opensAt": null,
      "requiredSkills": ["Git", "JavaScript", "React"],
      "requiredDocuments": [],
      "tags": ["Paid", "Remote", "Tech"],
      "sourceId": "rozee",
      "sourceName": "Rozee.pk",
      "sourceUrl": "https://www.rozee.pk/",
      "applicationUrl": "",
      "applicationProcedure": "",
      "sourceVerified": true,
      "verificationStatus": "unverified",
      "sourceCheckedOn": null,
      "lastVerifiedAt": "2026-11-25 09:00:00",
      "featured": true,
      "status": "published",
      "isDemo": true,
      "isExpired": false,
      "postedAt": "2026-11-23",
      "createdBy": 2,
      "createdAt": "2026-11-28 01:25:46",
      "updatedAt": "2026-11-28 01:25:46"
    }
  ]
}
```

Example: `GET /opportunities?category=Internship&district=Quetta&deadline=upcoming&sort=deadline&page=1&limit=2`

#### `GET /opportunities/:id`

Public; admins can fetch any status. A draft/archived listing is `404 OPPORTUNITY_NOT_FOUND` for everyone else (the API does not reveal that an unpublished row exists).

Response `200`: the same opportunity object inside `data`.

#### `POST /opportunities`

Bearer + admin.

Body (required fields first):

| Field | Type | Rules |
| --- | --- | --- |
| `title` | string | 3–200 |
| `organization` | string | 2–200 |
| `description` | string | 20–5000 |
| `category` | enum | required |
| `location` | string | 2–200 |
| `district` | string | ≤120, optional |
| `deadline` | `YYYY-MM-DD` or `null` | optional |
| `education` | enum | defaults `Any` |
| `minExperienceYears` | integer 0–40 | defaults `0` |
| `sourceId` | string ≤40 | must exist in `opportunity_sources` |
| `sourceUrl` | URL or `null` | defaults to the source's URL |
| `sourceVerified` | boolean | defaults from the source |
| `requiredSkills` | string[] (≤50) or comma string | optional |
| `tags` | string[] (≤50) or comma string | optional |
| `featured` | boolean | defaults `false` |
| `status` | enum | `draft` (default), `published`, `archived` |
| `postedAt` | `YYYY-MM-DD` | defaults to today |

```json
{
  "title": "Software Engineering Internship 2027",
  "organization": "Rozee.pk listed technology firms",
  "description": "Paid software engineering internships with Pakistani technology companies, including remote options.",
  "category": "Internship",
  "location": "Lahore / Remote",
  "district": "Lahore",
  "deadline": "2027-03-31",
  "education": "Bachelor",
  "sourceId": "rozee",
  "requiredSkills": ["Git", "JavaScript", "React"],
  "tags": ["Paid", "Remote"],
  "featured": true
}
```

Response `201`: created opportunity object (`message`: `"Opportunity created successfully."`). New listings default to `draft`; publish them with `PATCH /opportunities/:id/status`.

Errors: `403 FORBIDDEN_ROLE`, `422 VALIDATION_ERROR`, `422 INVALID_SOURCE`, `401 UNAUTHORIZED`.

#### `PUT /opportunities/:id`

Bearer + admin. Partial update: send any subset of the create fields; at least one is required. Omitted fields keep their value. Sending `sourceId` re-derives `sourceUrl`/`sourceVerified` from the source.

Response `200`: updated opportunity.

#### `PATCH /opportunities/:id/status`

Bearer + admin.

```json
{ "status": "published" }
```

Allowed: `draft`, `published`, `archived`. Response `200`: updated opportunity. Errors: `404 OPPORTUNITY_NOT_FOUND`, `422 VALIDATION_ERROR`.

#### `PATCH /opportunities/:id/verification`

Bearer + admin. Module 4A research-review endpoint. Changes `verification_status`, records the evidence and appends a `verification_logs` row.

```json
{
  "status": "verified",
  "sourceUrl": "https://www.beef.org.pk/scholarships/cmspp",
  "sourceCheckedOn": "2026-11-28",
  "note": "Deadline and quota read from the official PDF."
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `status` | enum | `unverified`, `pending_review`, `verified`, `rejected`, `expired` — required |
| `sourceUrl` | URL or `null` | original provider page; required when `status = verified` |
| `sourceCheckedOn` | `YYYY-MM-DD` or `null` | date a human read the source; required when `status = verified`; cannot be in the future |
| `note` | string ≤500 | optional audit context |

Behaviour:

- `verified` requires both `sourceUrl` and `sourceCheckedOn`, otherwise `422 VERIFICATION_REQUIRES_EVIDENCE` (missing fields listed in `details`).
- A check date after today (local date) is `422 VERIFICATION_DATE_IN_FUTURE`.
- Only `verified` sets `sourceVerified = true` and refreshes `lastVerifiedAt`; any other status sets `sourceVerified = false` and keeps the previous audit timestamp.
- `sourceUrl`/`sourceCheckedOn` fall back to the stored values if omitted, so an `unverified` transition does not erase evidence.
- The response is the updated opportunity object and `message` is `"Verification status changed to verified."`.

Errors: `403 FORBIDDEN_ROLE`, `404 OPPORTUNITY_NOT_FOUND`, `422 VALIDATION_ERROR`, `422 VERIFICATION_REQUIRES_EVIDENCE`, `422 VERIFICATION_DATE_IN_FUTURE`.

#### `DELETE /opportunities/:id`

Bearer + admin. Hard delete; cascades its skills, tags, saved rows, and applications.

```json
{ "success": true, "message": "Opportunity deleted successfully.", "data": { "ok": true } }
```

Errors: `404 OPPORTUNITY_NOT_FOUND`.

---

### 4.4 Official sources

#### `GET /sources`

Public. Returns all 22 official portals, verified first, then alphabetical by name.

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": [
    {
      "id": "njp",
      "name": "National Job Portal (NJP)",
      "operator": "Government of Pakistan",
      "url": "https://www.njp.gov.pk/",
      "category": "Job",
      "region": "Pakistan",
      "description": "Official federal job portal listing public-sector vacancies across Pakistan.",
      "verified": true,
      "lastVerifiedAt": "2026-11-28 01:37:53",
      "createdAt": "2026-11-28 01:25:46",
      "updatedAt": "2026-11-28 01:37:53"
    }
  ]
}
```

#### `PATCH /sources/:id`

Bearer + admin. `:id` is the source slug.

```json
{ "verified": true }
```

Sets `verified` and `last_verified_at` on the source **and propagates the same values to every linked opportunity** (`source_verified`, `last_verified_at`).

Response `200`: updated source object. Errors: `404 SOURCE_NOT_FOUND`, `422 VALIDATION_ERROR`.

---

### 4.5 Student APIs

All routes in this section require a Bearer token with role `student`. Admins receive `403 FORBIDDEN_ROLE`.

#### `GET /student/profile`

Response `200`:

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": {
    "id": 1,
    "name": "Ayesha Khan",
    "email": "student@raahnumah.pk",
    "role": "student",
    "phone": "+92 300 0000001",
    "city": "Quetta",
    "district": "Quetta",
    "education": "Bachelor",
    "educationLevel": "Bachelor",
    "fieldOfStudy": "Computer Science",
    "institution": "University of Balochistan",
    "graduationYear": 2026,
    "dateOfBirth": null,
    "experienceYears": 1,
    "bio": "Final-year CS student interested in data and public-sector roles.",
    "skills": ["Power BI", "Python", "SQL"],
    "interests": ["Internships", "Scholarships"]
  }
}
```

#### `PUT /student/profile`

Partial update; at least one field. Updating `name`/`email` also updates the `users` row (`409 EMAIL_IN_USE` if taken). `skills` and `interests` are replaced wholesale.

| Field | Type | Rules |
| --- | --- | --- |
| `name` | string | 2–120 |
| `email` | string | valid email |
| `phone` | string | ≤30, digits/`+() -` |
| `city`, `district` | string | ≤120 |
| `education` | enum | `Matric`, `Intermediate`, `Bachelor`, `Master` |
| `fieldOfStudy`, `institution` | string | ≤160 |
| `graduationYear` | integer 1950–2100 or `null` | |
| `dateOfBirth` | `YYYY-MM-DD` or `null` | |
| `experienceYears` | integer 0–60 | |
| `bio` | string | ≤1000 |
| `skills`, `interests` | string[] (≤50) | comma-separated strings accepted |

```json
{
  "city": "Quetta",
  "education": "Bachelor",
  "experienceYears": 1,
  "skills": ["Python", "SQL", "Power BI"]
}
```

Response `200`: full profile (same shape as GET).

#### `PATCH /student/skills`

```json
{ "skills": ["Python", "SQL"], "interests": ["Scholarships"] }
```

Response `200`:

```json
{
  "success": true,
  "message": "Skills and interests updated successfully.",
  "data": {
    "skills": ["Power BI", "Python", "SQL"],
    "interests": ["Internships", "Scholarships"]
  }
}
```

#### `GET /student/dashboard`

Response `200`:

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": {
    "matchedOpportunities": 4,
    "savedOpportunities": 0,
    "applications": 5,
    "upcomingDeadlines": [
      {
        "id": 10,
        "title": "Commonwealth Master's Scholarships 2027",
        "organization": "Commonwealth Scholarship Commission",
        "category": "Scholarship",
        "deadline": "2026-12-10",
        "requiredSkills": ["Academic Excellence", "Development Impact", "English Proficiency"]
      }
    ],
    "statusBreakdown": {
      "Draft": 1,
      "Submitted": 1,
      "Under Review": 2,
      "Shortlisted": 1,
      "Accepted": 0,
      "Rejected": 0,
      "Withdrawn": 0
    },
    "profileCompleteness": 100
  }
}
```

`upcomingDeadlines` contains up to 5 full opportunity objects (trimmed above); `matchedOpportunities` counts published listings whose education level and skills overlap the student's profile.

#### `GET /student/applications`

All tracking records for the signed-in student, newest first. Response `data` is an array:

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": [
    {
      "id": 5006,
      "studentId": 1,
      "opportunityId": 16,
      "status": "Submitted",
      "notes": "Sent my GitHub profile.",
      "appliedAt": "2026-11-28",
      "updatedAt": "2026-11-28 01:28:17",
      "checklist": {
        "CNIC Copy": true,
        "Cover Letter": false,
        "Resume": true,
        "Transcript": false
      }
    }
  ]
}
```

#### `POST /student/applications`

Start tracking an opportunity. Only `published` opportunities can be tracked.

```json
{ "opportunityId": 16 }
```

- New record → `201`, default checklist (Resume, Transcript, Cover Letter, CNIC Copy), `alreadyApplied` absent.
- Duplicate (unique per student + opportunity) → `200` with the existing record plus `"alreadyApplied": true`.

```json
{
  "success": true,
  "message": "Application tracking started.",
  "data": {
    "id": 5007,
    "studentId": 1,
    "opportunityId": 16,
    "status": "Submitted",
    "notes": "",
    "appliedAt": "2026-11-28",
    "updatedAt": "2026-11-28 01:28:17",
    "checklist": {
      "Resume": false,
      "Transcript": false,
      "Cover Letter": false,
      "CNIC Copy": false
    }
  }
}
```

Errors: `404 OPPORTUNITY_NOT_FOUND`, `422 OPPORTUNITY_NOT_OPEN` (draft/archived), `422 VALIDATION_ERROR`.

#### `GET /student/applications/:id`

One record belonging to the signed-in student. Another student's ID returns `404 APPLICATION_NOT_FOUND` (not 403), so IDs cannot be probed.

#### `PATCH /student/applications/:id`

Update checklist, notes, or status. At least one field.

| Field | Type | Rules |
| --- | --- | --- |
| `status` | enum | students may only send `Submitted` or `Withdrawn` |
| `notes` | string | ≤2000 |
| `checklist` | object | `{ "<item>": boolean }`, ≤20 keys, keys must already exist on that application |

Transitions:

- `Submitted` is allowed only from `Draft`; otherwise `422 INVALID_STATUS_TRANSITION`.
- `Withdrawn` is blocked from `Accepted`/`Rejected`; otherwise `422 INVALID_STATUS_TRANSITION`.
- Unknown checklist keys → `422 INVALID_CHECKLIST` with details.

```json
{ "checklist": { "Resume": true, "CNIC Copy": true }, "notes": "Transcript uploaded." }
```

Response `200`: full application object.

#### `GET /student/applications/:id/checklist`

Response `200`:

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": { "Resume": true, "Transcript": false, "Cover Letter": false, "CNIC Copy": true }
}
```

#### `POST /student/applications/:id/checklist`

Upserts the generated checklist for one application. The Python checklist engine calls this with the student's forwarded Bearer token after `POST /intelligence/checklist/generate` with `persistApplicationId`.

| Field | Type | Rules |
| --- | --- | --- |
| `items` | array | 1–30 items |
| `items[].documentType` | string | 2–80 characters; compared case-insensitively, so duplicates update the first row |
| `items[].required` | boolean | Defaults to `true`; stored in `application_documents.is_required` |
| `items[].completed` | boolean | Defaults to `false`; stored in `application_documents.is_submitted` |

```json
{
  "items": [
    { "documentType": "Academic transcript", "required": true, "completed": false },
    { "documentType": "Recommendation letter", "required": false, "completed": true }
  ]
}
```

Response `200`: the full application object, including the merged `documents` array. Another student's application returns `404 APPLICATION_NOT_FOUND`. Errors: `422 VALIDATION_ERROR`.

#### `GET /student/saved`

Response `200` — a flat array of opportunity IDs, newest save first:

```json
{ "success": true, "message": "Operation successful.", "data": [16, 12, 5] }
```

#### `POST /student/saved/:id/toggle`

Adds or removes the opportunity from the saved list (only published opportunities can be added) and returns the new full ID array.

```json
{ "success": true, "message": "Saved opportunities updated.", "data": [16, 12] }
```

Errors: `404 OPPORTUNITY_NOT_FOUND`.

#### `DELETE /student/saved`

```json
{ "success": true, "message": "Saved opportunities cleared.", "data": [] }
```

#### `GET /student/notifications`

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": [
    {
      "id": 1,
      "studentId": 1,
      "title": "Deadline approaching",
      "text": "HEC Need-Based Scholarship closes on 31 Jan 2027.",
      "type": "deadline",
      "read": false,
      "date": "2026-11-27",
      "link": "/student/opportunity/5"
    }
  ]
}
```

#### `POST /student/notifications/read-all`

Marks every notification for the student as read and returns the updated list. Message: `"All notifications marked as read."`.

#### `PATCH /student/notifications/:id`

Body `{ "read": true }`. Returns the updated list. Unknown/other-student IDs → `404 NOTIFICATION_NOT_FOUND`.

#### `GET /student/settings`

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": { "emailUpdates": true, "deadlineReminders": true, "weeklyDigest": false, "smsAlerts": false }
}
```

#### `PUT /student/settings`

Partial update, at least one boolean. Returns the complete settings object. Message: `"Notification settings saved."`.

#### `POST /student/eligibility`

Rule-based eligibility check against one opportunity. The opportunity must be published.

```json
{
  "opportunityId": 21,
  "answers": { "education": "Bachelor", "experienceYears": 0, "skills": [] }
}
```

Response `200`:

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": {
    "eligible": false,
    "score": 0,
    "missingSkills": ["Proposal Writing", "Prototyping", "Research"],
    "educationOk": false,
    "experienceOk": false,
    "reasons": [
      "This listing asks for Master education or above.",
      "At least 1 year(s) of experience is requested.",
      "Add these skills to your profile: Proposal Writing, Prototyping, Research."
    ]
  }
}
```

Score formula: `100 − 20 per missing skill − 25 if education is insufficient − 15 if experience is insufficient`, floored at 0. Education order: Matric < Intermediate < Bachelor < Master; `Any` always passes.

#### `GET /student/skill-gap`

Compares the signed-in student's skills with skills required by published opportunities.

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": {
    "matched": ["Power BI", "Python", "SQL"],
    "gaps": ["Communication", "Excel", "React"],
    "topSkills": [
      { "skill": "Communication", "count": 4 },
      { "skill": "Computer Literacy", "count": 4 }
    ],
    "requiredCount": 51,
    "opportunityCount": 24
  }
}
```

`topSkills` is capped at 8; `gaps`/`matched` list every distinct skill found.

---

### 4.6 Admin APIs

All routes in this section require a Bearer token with role `admin`. Students receive `403 FORBIDDEN_ROLE`.

#### `GET /admin/dashboard`

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": {
    "totalUsers": 6,
    "totalStudents": 5,
    "totalOpportunities": 25,
    "publishedOpportunities": 24,
    "pendingVerification": 0,
    "applicationsSubmitted": 6,
    "activeSources": 22,
    "unverifiedSources": 0,
    "featuredOpportunities": 6,
    "statusBreakdown": {
      "Draft": 1,
      "Submitted": 1,
      "Under Review": 2,
      "Shortlisted": 1,
      "Accepted": 1,
      "Rejected": 0,
      "Withdrawn": 0
    },
    "categoryBreakdown": [
      { "category": "Scholarship", "count": 7 },
      { "category": "Internship", "count": 7 },
      { "category": "Fellowship", "count": 1 },
      { "category": "Training", "count": 2 },
      { "category": "Job", "count": 4 },
      { "category": "Competition", "count": 3 }
    ],
    "applicationsOverTime": [
      { "label": "Oct", "count": 2 },
      { "label": "Nov", "count": 4 }
    ],
    "upcomingDeadlines": [
      { "id": 10, "title": "Commonwealth Master's Scholarships 2027", "deadline": "2026-12-10" }
    ]
  }
}
```

`pendingVerification` = published opportunities whose `source_verified` is 0. `applicationsOverTime` covers the last six months (always six entries). `upcomingDeadlines` has up to 5 full opportunity objects (trimmed above).

#### `GET /admin/students`

Query parameters: `search` (name/email/city), `district` (exact), `education` (`Matric`…`Master`). No pagination; returns matching students sorted by name.

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": [
    {
      "id": 1,
      "name": "Ayesha Khan",
      "email": "student@raahnumah.pk",
      "role": "student",
      "city": "Quetta",
      "education": "Bachelor",
      "skills": ["Power BI", "Python", "SQL"],
      "applications": 5,
      "saved": 0,
      "createdAt": "2026-11-28 01:25:45",
      "completeness": 100
    }
  ]
}
```

#### `GET /admin/applications`

Query parameters: `search` (student name/email or opportunity title), `status` (any application status). No pagination; newest first.

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": [
    {
      "id": 5006,
      "studentId": 1,
      "opportunityId": 16,
      "status": "Submitted",
      "notes": "Sent my GitHub profile.",
      "appliedAt": "2026-11-28",
      "updatedAt": "2026-11-28 01:28:17",
      "checklist": { "CNIC Copy": true, "Cover Letter": false, "Resume": true, "Transcript": false },
      "student": { "id": 1, "name": "Ayesha Khan", "email": "student@raahnumah.pk" },
      "opportunity": {
        "id": 16,
        "title": "Software Engineering Internship",
        "organization": "Rozee.pk listed technology firms",
        "category": "Internship",
        "location": "Lahore / Remote",
        "deadline": "2026-12-31",
        "status": "published"
      }
    }
  ]
}
```

#### `PATCH /admin/applications/:id`

Set any application status (admin-only; students cannot set final statuses).

```json
{ "status": "Under Review" }
```

Allowed statuses: `Draft`, `Submitted`, `Under Review`, `Shortlisted`, `Accepted`, `Rejected`, `Withdrawn`.

Response `200`: the updated application with nested `student` and `opportunity` (same shape as the list). Errors: `404 APPLICATION_NOT_FOUND`, `422 VALIDATION_ERROR`.

### 4.7 Intelligence proxy APIs

These routes authenticate the student in Express, validate the request shape, and forward it to the internal Python service (`INTELLIGENCE_URL`, default `http://127.0.0.1:8001`). The Python service is never called directly by the browser. Its `{success, message, data}` envelope is passed through unchanged; the payload contracts and formulas are documented in [INTELLIGENCE_SERVICE.md](file:///S:/Raahnumah/docs/INTELLIGENCE_SERVICE.md).

| Endpoint | Forwards to | Purpose |
| --- | --- | --- |
| `POST /intelligence/eligibility/check` | `POST /api/v1/eligibility/check` | One student vs one opportunity |
| `POST /intelligence/eligibility/batch` | `POST /api/v1/eligibility/batch` | One student vs up to 50 opportunities |
| `POST /intelligence/matching/recommend` | `POST /api/v1/matching/recommend` | Weighted, ranked recommendations |
| `POST /intelligence/checklist/generate` | `POST /api/v1/checklist/generate` | Published-document checklist, optional persistence |
| `POST /intelligence/skills/analyze` | `POST /api/v1/skills/analyze` | Skill coverage and learning priorities |

Common rules:

- Bearer token + `student` role are required; admins receive `403 FORBIDDEN_ROLE`.
- Provide either an inline `opportunity` object or an `opportunityId`. With an `opportunityId`, the Python service reads the opportunity through its own service account.
- Body fields use camelCase. Validation failures return `422 VALIDATION_ERROR` with `error.details`.
- `503 INTELLIGENCE_UNAVAILABLE` / `503 INTELLIGENCE_TIMEOUT` mean the Python service is down or too slow; `502 INTELLIGENCE_INVALID_RESPONSE` means it returned unreadable JSON. Internal hosts and service keys are never echoed.

#### `POST /intelligence/eligibility/check`

```json
{
  "student": {
    "educationLevel": "Bachelor",
    "cgpa": 3.5,
    "age": 22,
    "district": "Quetta",
    "skills": ["JavaScript", "SQL"]
  },
  "opportunityId": 16
}
```

Response `200` (abridged):

```json
{
  "success": true,
  "message": "Eligibility assessed: ELIGIBLE.",
  "data": {
    "status": "ELIGIBLE",
    "summary": "The profile satisfies every published eligibility rule that applies.",
    "results": [
      { "rule": "Minimum CGPA", "status": "MATCHED", "reason": "CGPA 3.50 satisfies the published minimum of 3.00." }
    ],
    "missing_information": [],
    "manual_review": [],
    "counts": { "MATCHED": 4, "FAILED": 0, "MISSING_INFORMATION": 0, "NOT_APPLICABLE": 0, "MANUAL_REVIEW": 0 },
    "source_url": "https://beef.org.pk/...",
    "source_checked_on": "2026-11-28",
    "disclaimer": "This assessment compares your profile with the published criteria only. It is not a guarantee of selection; the opportunity provider makes the final decision."
  }
}
```

#### `POST /intelligence/eligibility/batch`

```json
{ "student": { "educationLevel": "Bachelor", "cgpa": 3.2 }, "opportunities": [ { "id": 1 }, { "id": 2 } ] }
```

Returns `results` per opportunity plus aggregate `counts` and a `student_summary` of missing profile fields.

#### `POST /intelligence/matching/recommend`

```json
{
  "student": { "educationLevel": "Bachelor", "cgpa": 3.5, "district": "Quetta", "skills": ["JavaScript", "SQL"], "interests": ["software development"] },
  "opportunities": [ { "id": 16, "title": "Software Engineering Internship", "educationLevel": "Bachelor", "minCgpa": 3.0, "requiredSkills": ["JavaScript", "SQL"] } ],
  "weights": { "education": 0.3, "academic": 0.25, "fieldOfInterest": 0.2, "skills": 0.15, "geography": 0.1 },
  "limit": 10
}
```

Set `loadFromBackend: true` (with no `opportunities`) to let the Python service page through every published listing using its service account. Ineligible opportunities are excluded unless `includeIneligible: true`.

#### `POST /intelligence/checklist/generate`

```json
{
  "opportunityId": 16,
  "student": { "district": "Quetta", "domicileDistrict": "Quetta", "hasCnic": true },
  "completedItems": ["Academic transcript"],
  "persistApplicationId": 42
}
```

When `persistApplicationId` is present, Express forwards the student's Bearer token to `POST /student/applications/:id/checklist` and the response includes `persistence: { requested, saved, application_id, error }`. Persistence failure does not discard the generated checklist.

#### `POST /intelligence/skills/analyze`

```json
{
  "studentSkills": ["HTML", "CSS", "JavaScript", "Python"],
  "requiredSkills": ["JavaScript", "React", "Node.js", "SQL", "Git"],
  "preferredCareerField": "Web Development",
  "opportunityTitle": "Frontend Internship"
}
```

Returns `matched_skills`, `missing_skills`, `coverage_percentage`, prioritized `recommendations` with curated `resources`, and a disclaimer that coverage is not a selection probability.

### 4.8 Feedback APIs (Module 7A)

Voluntary product feedback. A submission is always anonymous to administrators: the handler stores `student_id` only when a valid Bearer token is present, and every read path (`/feedback/my`, `/admin/feedback`, `/admin/feedback/analysis`) excludes it from the response.

#### `POST /feedback`

`Auth: optional`. Anonymous submissions are accepted so participation stays voluntary.

```json
{
  "overallRating": 4,
  "findingEase": 4,
  "eligibilityClarity": 3,
  "checklistUsefulness": 5,
  "mostUsefulFeature": "Application checklist",
  "mainDifficulty": "Eligibility wording in some listings",
  "suggestions": "Add district filters to search"
}
```

All four ratings are integers 1–5. `mostUsefulFeature` is required (2–120 characters). The two free-text fields are optional, trimmed, and capped at 1000 characters. Returns `201` with the stored entry (no `studentId`). Rate limiting is inherited from the global API limiter; the shared authentication limiter is not applied because no credentials are checked.

#### `GET /feedback/my`

`Auth: student`. Returns the signed-in student's own entries, newest first.

#### `GET /admin/feedback`

`Auth: admin`. Returns an aggregate computed from MySQL only:

| Field | Meaning |
| --- | --- |
| `total` | number of submissions |
| `averageSatisfaction` | mean of `overallRating`, one decimal, or `null` |
| `averages` | `findingEase`, `eligibilityClarity`, `checklistUsefulness` |
| `satisfactionDistribution` | counts for ratings `1`–`5` |
| `mostUsefulFeature`, `featureCounts` | most chosen feature and full counts |
| `commonDifficulties` | top 10 exact-text difficulty counts |
| `suggestions` | latest 20 suggestion texts with dates |
| `recent` | latest 20 entries (rating, feature, difficulty, suggestion, date) |
| `analysisReady` | `true` once `total >= 5` |

#### `GET /admin/feedback/analysis`

`Auth: admin`. Sends only anonymous text and ratings to the Python service (`POST /api/v1/feedback/analyze`) and returns its `data` object unchanged: `sample_size`, `reliability` (`insufficient_sample` or `descriptive_only`), satisfaction averages/distribution/monthly trend, `suggestion_themes` (TF-IDF + agglomerative clustering when at least 5 responses and scikit-learn is usable), `frequent_terms`, `difficulties`, `original_suggestions`, `original_difficulties`, `summary`, and a fixed non-significance `disclaimer`. When Python is unavailable the admin page still shows the MySQL aggregate and marks the analysis section unavailable.

---

## 5. Resource objects

### Opportunity

| Field | Type | Notes |
| --- | --- | --- |
| `id` | number | |
| `title`, `organization`, `description`, `location` | string | |
| `category` | enum | |
| `district` | string | `""` when unknown |
| `geographicScope` | string | published eligibility area, `""` when not stated |
| `education`, `educationLevel` | enum | both keys carry the same value for frontend compatibility |
| `minExperienceYears` | number | |
| `deadline` | `YYYY-MM-DD` or `null` | |
| `opensAt` | `YYYY-MM-DD` or `null` | application opening date |
| `requiredSkills`, `requiredDocuments`, `tags` | string[] | |
| `sourceId`, `sourceName`, `sourceUrl` | string | |
| `applicationUrl` | string | form/apply link, `""` when it is the source page |
| `applicationProcedure` | string | published steps, `""` when not published |
| `sourceVerified` | boolean | the portal itself is trusted |
| `verificationStatus` | enum | `unverified` / `pending_review` / `verified` / `rejected` / `expired` |
| `sourceCheckedOn` | `YYYY-MM-DD` or `null` | date a human read the original source |
| `lastVerifiedAt` | datetime or `null` | |
| `featured` | boolean | |
| `status` | `draft` / `published` / `archived` | |
| `isDemo` | boolean | `true` = demonstration record, not human-verified |
| `isExpired` | boolean | `true` when `deadline` is before today (local date) |
| `postedAt` | `YYYY-MM-DD` | |
| `createdBy` | number or `null` | admin user ID |
| `createdAt`, `updatedAt` | datetime string | |

### Student profile

`id`, `name`, `email`, `role`, `phone`, `city`, `district`, `education` + `educationLevel`, `fieldOfStudy`, `institution`, `graduationYear`, `dateOfBirth`, `experienceYears`, `bio`, `skills[]`, `interests[]`.

### Application

`id`, `studentId`, `opportunityId`, `status`, `notes`, `appliedAt`, `updatedAt`, `checklist` (object of item → boolean). Admin responses add `student` and `opportunity` sub-objects.

### Notification

`id`, `studentId`, `title`, `text`, `type` (`info|deadline|success|document|warning`), `read`, `date`, `link`.

### Source

`id` (slug), `name`, `operator`, `url`, `category`, `region`, `description`, `verified`, `lastVerifiedAt`, `createdAt`, `updatedAt`.

---

## 6. Error handling

| HTTP | Code | When |
| --- | --- | --- |
| 400 | `INVALID_JSON` | Malformed JSON body |
| 400 | `INVALID_PASSWORD` | Wrong current password on change |
| 401 | `UNAUTHORIZED` | Missing/invalid/expired token; account deleted |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |
| 403 | `FORBIDDEN_ROLE` | Student on an admin route, admin on a student route, or non-admin requesting unpublished statuses |
| 403 | `ACCOUNT_DISABLED` | `is_active = 0` |
| 403 | `CORS_ORIGIN_DENIED` | Browser origin not in `CORS_ORIGIN` |
| 404 | `ROUTE_NOT_FOUND` | Unknown method/path |
| 404 | `PROFILE_NOT_FOUND` | Student profile row missing |
| 404 | `OPPORTUNITY_NOT_FOUND` | Missing, deleted, or unpublished (to non-admins) |
| 404 | `SOURCE_NOT_FOUND` | Unknown source slug |
| 404 | `APPLICATION_NOT_FOUND` | Missing or owned by another student |
| 404 | `NOTIFICATION_NOT_FOUND` | Missing or owned by another student |
| 409 | `EMAIL_IN_USE` | Register/update with an existing email |
| 409 | `DUPLICATE_RESOURCE` | Other unique-key violation |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 100 kb |
| 422 | `VALIDATION_ERROR` | Any Zod validation failure; `details` lists fields |
| 422 | `OPPORTUNITY_NOT_OPEN` | Tracking a draft/archived opportunity |
| 422 | `INVALID_SOURCE` | `sourceId` not in the sources table |
| 422 | `INVALID_STATUS_TRANSITION` | Illegal student application transition |
| 422 | `INVALID_CHECKLIST` | Unknown checklist item |
| 422 | `VERIFICATION_REQUIRES_EVIDENCE` | `status = verified` without `sourceUrl` or `sourceCheckedOn` |
| 422 | `VERIFICATION_DATE_IN_FUTURE` | `sourceCheckedOn` is after today |
| 429 | `RATE_LIMITED` | Auth rate limit exceeded |
| 500 | `INTERNAL_ERROR` | Unhandled server/database failure; details stay server-side |

Validation error example (HTTP 422):

```json
{
  "success": false,
  "message": "Some fields are invalid. Please check the highlighted values.",
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields are invalid. Please check the highlighted values.",
    "details": [
      { "field": "email", "message": "Enter a valid email address." },
      { "field": "password", "message": "Password must be at least 8 characters." }
    ]
  }
}
```

Rate-limit error (HTTP 429):

```json
{
  "success": false,
  "message": "Too many authentication attempts. Please wait and try again.",
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many authentication attempts. Please wait and try again."
  }
}
```

Operational rules: never branch on `error.message`; branch on `error.code` or the HTTP status. 5xx bodies never include SQL/database text; `error.stack` appears only outside production and only for 5xx.

---

## 7. Pagination, filtering, sorting

Pagination exists on `GET /opportunities` only:

| Parameter | Default | Max | Metadata |
| --- | --- | --- | --- |
| `page` | 1 | — | `X-Page` |
| `limit` | 100 | 100 | `X-Page-Size`; total rows in `X-Total-Count` |

`X-Total-Count` is the number of matching rows **before** pagination, so pages = `ceil(X-Total-Count / limit)`.

Filtering matrix:

| Endpoint | Filters |
| --- | --- |
| `GET /opportunities` | `search`, `category`, `district`, `education`, `deadline`, `deadlineBefore`, `deadlineAfter`, `featured`, `status`, `sort`, `page`, `limit` |
| `GET /admin/students` | `search`, `district`, `education` |
| `GET /admin/applications` | `search`, `status` |

Notes:

- Text filters are trimmed; `search` is a case-insensitive `LIKE` with `%`/`_` escaped.
- Empty query values (`?category=`) are treated as “not provided”.
- `featured` accepts `true`/`false` (strings or booleans).
- `sort=relevance` = featured first, then newest; `deadline` puts rows without a deadline last; `newest` sorts by `postedAt` desc; `title`/`category` are alphabetical.
- Admin list endpoints return every matching row (the admin UI filters client-side). Add pagination at the API layer if the dataset grows beyond a few thousand rows.

---

## 8. React integration

### 8.1 Environment

`frontend/.env`:

```
VITE_USE_MOCK=false
VITE_API_URL=http://localhost:5000/api
# or leave VITE_API_URL unset and use the Vite proxy below
```

`frontend/vite.config.js` already proxies `/api` to `http://localhost:5000`, so `VITE_API_URL=/api` works without CORS in development. When the frontend is served from another origin, add that origin to backend `CORS_ORIGIN` (comma-separated).

### 8.2 Axios client and envelope unwrap

The API returns `{ success, message, data }`. The frontend keeps its existing page contracts by unwrapping once in the service layer ([frontend/src/services/api.js](file:///S:/Raahnumah/frontend/src/services/api.js)):

```js
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  response => response,
  error => {
    const payload = error.response?.data?.error;
    if (payload?.message) {
      error.message = payload.message;   // safe server text
      error.details = payload.details;   // [{ field, message }] on 422
      error.code = payload.code;         // stable machine code
    }
    return Promise.reject(error);
  },
);

// Every service function goes through this helper.
const live = async config => {
  const { data } = await apiClient.request(config);
  if (data && typeof data === 'object' && data.success === true && 'data' in data) return data.data;
  return data;
};
```

Pages therefore still receive raw arrays/objects, exactly like the mock implementation. If you add a new service call, use `live()` rather than reading `response.data` directly.

### 8.3 Login, storage, logout

```js
const result = await live({ method: 'post', url: '/auth/login', data: { email, password } });
localStorage.setItem('token', result.token);
localStorage.setItem('user', JSON.stringify(result.user));
```

- Keep the JWT in `localStorage` (or an httpOnly cookie if you add a proxy) and attach it with the request interceptor.
- On `401`, clear `token`/`user` and send the user to `/login`; the backend already returns a safe message.
- On logout, call `POST /auth/logout` (fire-and-forget) and then remove the token locally. The server does not keep a token blacklist.

### 8.4 Paginated lists in React

Because pagination is in headers, request the raw axios response for infinite-scroll/paged views:

```js
const { data, headers } = await apiClient.get('/opportunities', {
  params: { search, category, district, education, deadline, sort, page, limit: 12 },
});

const items = data.data;                    // envelope payload
const total = Number(headers['x-total-count']);
const pageSize = Number(headers['x-page-size']);
```

For a simple “load everything” page, `opportunityService.getAll()` is sufficient (default `limit=100`).

### 8.5 Form validation

The backend returns `422` with `error.details: [{ field, message }]`. Map `field` to the form input name:

```js
catch (error) {
  if (error.code === 'VALIDATION_ERROR') {
    const fieldErrors = Object.fromEntries(error.details.map(d => [d.field, d.message]));
    setErrors(fieldErrors);
  } else {
    setFormError(error.message);
  }
}
```

### 8.6 Role-aware UI

- `result.user.role` from login/register is the only source of truth for client-side routing (`student` vs `admin`).
- The client role is a UX hint. The server re-checks the database role on every request, so hiding a button is not a security control.
- `AuthContext.refreshUser()` can be wired to `GET /auth/me` after a page reload if you want fresh role/name data; the current implementation trusts the cached `user` object until the next login.

### 8.7 Frontend contract changes in this revision

| Change | Impact | Mitigation already applied |
| --- | --- | --- |
| Success bodies wrapped in `{ success, message, data }` | Any code reading `response.data` directly would see the envelope | `live()` in `api.js` unwraps; all pages/services unchanged |
| Error bodies gain `success: false` and top-level `message` | Additive only | Existing `error.response.data.error.message` interceptor unchanged |
| `POST /auth/change-password` now returns `{ ok: true }` in `data` instead of `{ ok, message }` | Message moved to envelope `message` | `authService.changePassword` ignores the body |
| No URL, method, status, or payload-field changes | — | 48-check smoke suite rerun green |

---

## 9. Python intelligence service integration

The intelligence service is a separate FastAPI process. Browsers never call it; every request goes through the authenticated Express proxy in §4.7.

### 9.1 Architecture

```
React (student) ──Bearer──▶ Express /api/intelligence/* ──HTTP──▶ FastAPI 127.0.0.1:8001
                                   │                                   │
                                   └── students, applications,      └── engines; may call back
                                       opportunities (MySQL)            to Express with a service account
```

- The Python service binds `127.0.0.1` by default and is not exposed publicly.
- `INTELLIGENCE_API_KEY` (Express) must equal `INTELLIGENCE_API_KEY` (Python). When set, every module route requires `X-Service-Key`; `/health` stays open for local probes.
- CORS in Python is an explicit allowlist (`INTELLIGENCE_CORS_ORIGINS`), never `*`.
- Express enforces the student role before forwarding. The Python service trusts only the shared key and the network boundary.

### 9.2 Service account for opportunity reads

When a request contains `opportunityId` or `loadFromBackend: true`, Python reads opportunities through Express using a dedicated least-privilege account:

```bash
cd S:/Raahnumah/backend
SVC_PASS='choose-a-strong-password' node -e "require('./src/utils/password').hashPassword(process.env.SVC_PASS).then(console.log)"
```

```sql
INSERT INTO users (name, email, password_hash, role)
VALUES ('Intelligence Service', 'intelligence@raahnumah.pk', '<bcrypt-hash>', 'student');
```

The service logs in with `POST /auth/login`, caches the JWT, and retries once on `401`. Because the role is re-read from MySQL on every request, revoking access is `UPDATE users SET is_active = 0 WHERE email = 'intelligence@raahnumah.pk';`. Rotate the password with `POST /auth/change-password`.

Checklist persistence is different: it uses the **student's forwarded token**, so ownership checks stay in Express and the service account never writes application data.

### 9.3 Configuration

| Service | Variable | Meaning |
| --- | --- | --- |
| Express | `INTELLIGENCE_URL` | Python base URL (default `http://127.0.0.1:8001`) |
| Express | `INTELLIGENCE_API_KEY` | Shared secret sent as `X-Service-Key` |
| Express | `INTELLIGENCE_TIMEOUT_MS` | Upstream timeout (default `8000`) |
| Python | `INTELLIGENCE_API_KEY` | Must match Express |
| Python | `RAAHNUMA_BACKEND_URL` | Express base URL (default `http://localhost:5000/api`) |
| Python | `RAAHNUMA_SERVICE_EMAIL/PASSWORD` | Service account for opportunity reads |
| Python | `INTELLIGENCE_HOST` / `INTELLIGENCE_PORT` | Bind address (default `127.0.0.1:8001`) |
| Python | `INTELLIGENCE_CORS_ORIGINS` | Comma-separated allowlist |

The reference client implementation lives in [intelligence/app/repositories/backend.py](file:///S:/Raahnumah/intelligence/app/repositories/backend.py). It unwraps the `{success, message, data}` envelope and maps API fields (including `eligibility` and `documents`) into the engine's `OpportunityRules` model.

### 9.4 Batch job pattern

1. `GET /health` on both services.
2. `POST /api/v1/matching/recommend` with `loadFromBackend: true` to score every published opportunity in one call.
3. For a cohort, call `/api/v1/eligibility/batch` in chunks of ≤50 opportunities.
4. Persist only checklists through `POST /student/applications/:id/checklist` with a student token. There is no recommendation write endpoint; store analytics in the service's own datastore or insert `notifications` rows with an owner-approved database user.

### 9.5 Error, rate-limit and retry rules

- Branch on `error.code`, not message text. Proxy-specific codes: `INTELLIGENCE_UNAVAILABLE`, `INTELLIGENCE_TIMEOUT`, `INTELLIGENCE_INVALID_RESPONSE`.
- Python `422 VALIDATION_ERROR` details pass through; Python `401/403` (service-key misconfiguration) is mapped to `502` so students never see an authentication prompt.
- Retry with exponential backoff on network errors and `503`. Auth rate limits apply only to login calls; cached tokens avoid them.
- Never log tokens, service passwords, or the `X-Service-Key`.
- Set a timeout on every outbound call (the backend default is 8 s; the Python upstream client uses 10 s).

---

## 10. Quick reference — cURL

```bash
# Login
curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student@raahnumah.pk","password":"student123"}'

# Current user
curl -s http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer $TOKEN"

# Published internships in Quetta
curl -s "http://localhost:5000/api/opportunities?category=Internship&district=Quetta&deadline=upcoming&sort=deadline"

# Track an application
curl -s -X POST http://localhost:5000/api/student/applications \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"opportunityId":16}'

# Admin: publish a listing
curl -s -X PATCH http://localhost:5000/api/opportunities/13/status \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"status":"published"}'

# Admin: verify a source (propagates to linked listings)
curl -s -X PATCH http://localhost:5000/api/sources/njp \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"verified":true}'
```

Related documents: [backend/README.md](file:///S:/Raahnumah/backend/README.md) (install, env, security checklist) · [DATABASE_SCHEMA.md](file:///S:/Raahnumah/docs/DATABASE_SCHEMA.md) (tables, FKs, seed data) · [TESTING_REPORT.md](file:///S:/Raahnumah/docs/TESTING_REPORT.md) (frontend audit).
