# Raah-E-Youth Portal API (Modules 2A–8A)

REST backend for the Raah-E-Youth Portal opportunity platform: student accounts, verified
opportunity listings, application tracking, checklists, admin dashboards, a
student feedback pipeline and a proxy to the Python intelligence service.

- **Runtime:** Node.js 20+
- **Framework:** Express 4
- **Database:** MySQL 8 with `mysql2/promise`
- **Auth:** JWT access tokens + bcrypt password hashing
- **Validation:** Zod
- **Hardening:** Helmet, CORS allow-list, per-route rate limiting, centralized error handling

Full endpoint reference: [`../docs/API_DOCUMENTATION.md`](../docs/API_DOCUMENTATION.md)
Database reference: [`../docs/DATABASE_SCHEMA.md`](../docs/DATABASE_SCHEMA.md)
Integration report: [`../docs/INTEGRATION_REPORT.md`](../docs/INTEGRATION_REPORT.md)
Test evidence: [`../docs/TESTING_REPORT.md`](../docs/TESTING_REPORT.md)
Feedback status: [`../docs/FEEDBACK_REPORT.md`](../docs/FEEDBACK_REPORT.md)

---

## 1. Project structure

```
backend/
  src/
    config/        env.js (validated environment), db.js (pool + transactions)
    controllers/   thin HTTP layer for auth, student, opportunity, admin
    middleware/    auth, validate, rateLimit, errorHandler
    routes/        auth, student, opportunity, source, admin, feedback, intelligence
    services/      SQL + business logic + Python client
    validators/    Zod schemas
    utils/         ApiError, asyncHandler, jwt, password, mappers
    app.js         Express app (middleware, /api/health, routes, errors)
    server.js      bootstrap, DB check, graceful shutdown
  database/
    schema.sql     tables, enums, foreign keys, indexes (Module 3A)
    seed.sql       sources, demo opportunities, applications, reminders, audit logs
    migrations/    numbered SQL upgrades; scripts/ also contains idempotent upgrades for Modules 5B and 6
  scripts/
    init-db.js     creates the database, applies schema, seeds demo data
  tests/
    api.smoke.mjs  end-to-end API test suite (70 checks)
  .env.example
  package.json
```

---

## 2. Quick start

### Prerequisites

- Node.js 20 or newer
- MySQL 8 running locally (or reachable over the network)

### Create the database and a dedicated user

Run this as a MySQL administrator. Replace the password with your own strong
value; do not copy example passwords into production.

```sql
CREATE DATABASE IF NOT EXISTS raahnumah
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'raahnumah_app'@'localhost'
  IDENTIFIED BY 'choose-a-strong-password';

GRANT ALL PRIVILEGES ON raahnumah.* TO 'raahnumah_app'@'localhost';
FLUSH PRIVILEGES;
```

For production, prefer the narrowest grants that still let `npm run db:init`
create tables: `SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES`.

### Install, configure, initialise

```bash
cd backend
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
# Edit .env and set DB_* and a long random JWT_SECRET
```

Generate a JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Create the schema and load demo data:

```bash
npm run db:init
```

### Managed MySQL (Aiven)

Aiven requires TLS. Set these in `.env` in addition to the `DB_*` values:

```env
DB_SSL=true
DB_SSL_CA_PATH=C:/certs/aiven-ca.pem
DB_SSL_REJECT_UNAUTHORIZED=true
```

`src/config/mysqlSsl.js` passes the CA to both the runtime pool and
`scripts/init-db.js`. `npm run db:verify` checks TLS, student registration and
opportunity creation against the configured database, then removes its
temporary rows. Upgrading a database created before Module 3A requires the
one-time migration:

```bash
mysql --host <host> --port <port> --user <user> -p --ssl-mode=VERIFY_CA \
  --ssl-ca=<ca.pem> <database> < database/migrations/001_module3a.sql
```

Before deploying the Module 5B/6 student profile and dashboard code to an
existing database, run the idempotent schema upgrades from `backend/` with the
target database credentials configured:

```bash
npm run db:migrate:5b
npm run db:migrate:006
```

In particular, the dashboard profile query requires the `nationality` and
`graduation_status` columns added by migration 006. Do not use `db:init` as a
production migration; it is intended for initial setup.

Full connection details, deployment steps, troubleshooting and Python settings:
[`../docs/AIVEN_MYSQL_INTEGRATION.md`](../docs/AIVEN_MYSQL_INTEGRATION.md) and
[`../docs/DATABASE_SCHEMA.md`](../docs/DATABASE_SCHEMA.md) §12.

Start the API:

```bash
npm run dev      # nodemon
# or
npm start
```

Health check:

```bash
curl http://localhost:5000/api/health
```

```json
{ "status": "ok", "service": "raahnumah-api", "timestamp": "2026-11-28T01:28:52.000Z" }
```

---

## 3. Environment variables

All values are validated at startup (`src/config/env.js`). If a required value
is missing the process exits and prints only the invalid **key names**, never
their values.

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | no | `development` | `development`, `test` or `production` |
| `PORT` | no | `5000` | HTTP port |
| `CORS_ORIGIN` | no | `http://localhost:5101` | Comma-separated allowed origins |
| `DB_HOST` | no | `127.0.0.1` | MySQL host |
| `DB_PORT` | no | `3306` | MySQL port |
| `DB_USER` | **yes** | — | Database user |
| `DB_PASSWORD` | no | empty | Database password |
| `DB_NAME` | **yes** | — | Letters, numbers, underscore only |
| `DB_CONNECTION_LIMIT` | no | `10` | Pool size |
| `JWT_SECRET` | **yes** | — | Minimum 32 characters |
| `JWT_EXPIRES_IN` | no | `7d` | Access-token lifetime |
| `BCRYPT_ROUNDS` | no | `12` | 10–15 |
| `AUTH_RATE_LIMIT_MAX` | no | `20` | Attempts per window |
| `AUTH_RATE_LIMIT_WINDOW_MINUTES` | no | `15` | Window length |
| `INTELLIGENCE_URL` | no | `http://127.0.0.1:8001` | Internal Python service base URL |
| `INTELLIGENCE_API_KEY` | no | unset | Sent as `X-Service-Key`; must match Python |
| `INTELLIGENCE_TIMEOUT_MS` | no | `8000` | Proxy upstream timeout |

The test database in `tests/api.smoke.mjs` is any database you can freely
reset; never point the smoke test at production data.

---

## 4. NPM scripts

| Script | Purpose |
| --- | --- |
| `npm start` | Run `src/server.js` |
| `npm run dev` | Run with nodemon |
| `npm run db:init` | Create DB, apply `schema.sql`, seed demo data |
| `npm run db:seed` | Seed only (schema must already exist) |
| `npm run db:research:dry` | Validate `research/verified_opportunities.json` without writing |
| `npm run db:research` | Upsert researched opportunities by `research_ref` |
| `npm run test:api` | Start a test server and run all API checks |

`db:init` is idempotent: `CREATE TABLE IF NOT EXISTS`, `INSERT IGNORE` and
`ON DUPLICATE KEY UPDATE` keep existing rows intact.

Research records and the admin verification workflow are documented in
[docs/OPPORTUNITY_VERIFICATION.md](file:///S:/Raahnumah/docs/OPPORTUNITY_VERIFICATION.md).

---

## 5. Demo accounts (seeded, development only)

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@raahnumah.pk` | `student123` |
| Admin | `admin@raahnumah.pk` | `admin123` |
| Student | `sana@example.com` | `student123` |

Passwords are bcrypt-hashed at seed time. Delete or rotate these accounts before
any real deployment; never ship default credentials.

---

## 6. Security implementation

| Requirement | Implementation |
| --- | --- |
| No plain-text passwords | `bcrypt` hashes (`BCRYPT_ROUNDS`, 12 by default); hashes never leave the service layer |
| No trust in client roles | JWT contains only the user id; `authenticate` reloads `role`/`is_active` from MySQL on every request. Registration always creates a `student` and rejects `role: "admin"` |
| Validate request bodies | Zod schemas for every body, query and param (`src/validators`) |
| Parameterized SQL | All values passed as placeholders; only whitelisted columns/order expressions are interpolated |
| Unauthorized access | Missing/invalid/expired tokens → `401`; disabled accounts → `403 ACCOUNT_DISABLED` |
| Students blocked from admin APIs | `/api/admin/*`, opportunity writes and source verification require a database-backed `admin` role → `403 FORBIDDEN_ROLE` |
| Auth rate limiting | `/auth/register`, `/auth/login`, `/auth/change-password` use `express-rate-limit` |
| Centralized errors | `ApiError` + `errorHandler` return a consistent envelope; malformed JSON → 400; unknown route → 404 |
| No DB error leakage | SQL errors are logged server-side only; clients receive a generic 500. Stack traces are included only in non-production 5xx responses |
| No hard-coded DB credentials | `.env` only; `.env.example` contains placeholders |

Additional hardening: `helmet`, `x-powered-by` disabled, 100 kB JSON body limit,
CORS allow-list, `trust proxy` only in production, bcrypt dummy-hash comparison
for unknown emails to reduce account-enumeration timing differences.

### Known limitations

- JWTs are stateless. Logout discards the token on the client; changing a
  password does not revoke already-issued tokens. Add a token version or
  denylist if revocation is required.
- There is no refresh-token flow; clients re-login when the token expires.

---

## 7. API surface (summary)

Base path: `/api`

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/change-password`, `POST /auth/logout` |
| Student | `GET/PUT /student/profile`, `PATCH /student/skills`, `GET /student/dashboard`, `GET/PUT /student/settings` |
| Opportunities | `GET /opportunities`, `GET /opportunities/:id`, `POST/PUT/DELETE /opportunities[/:id]`, `PATCH /opportunities/:id/status`, `PATCH /opportunities/:id/verification` |
| Sources | `GET /sources`, `PATCH /sources/:id` |
| Applications | `GET/POST /student/applications`, `GET /student/applications/:id`, `PATCH /student/applications/:id`, `GET/POST /student/applications/:id/checklist` |
| Saved | `GET /student/saved`, `POST /student/saved/:id/toggle`, `DELETE /student/saved` |
| Notifications | `GET /student/notifications`, `PATCH /student/notifications/:id`, `POST /student/notifications/read-all` |
| Eligibility | `POST /student/eligibility`, `GET /student/skill-gap` |
| Intelligence proxy | `POST /intelligence/eligibility/check`, `POST /intelligence/eligibility/batch`, `POST /intelligence/matching/recommend`, `POST /intelligence/checklist/generate`, `POST /intelligence/skills/analyze` |
| Feedback | `POST /feedback` (anonymous allowed), `GET /feedback/my`, `GET /admin/feedback`, `GET /admin/feedback/analysis` |
| Admin | `GET /admin/dashboard`, `GET /admin/students`, `GET /admin/applications`, `PATCH /admin/applications/:id` |

Intelligence routes require a student token and forward to the FastAPI service;
setup for both processes is in
[`../intelligence/README.md`](file:///S:/Raahnumah/intelligence/README.md), and
the rule logic is in
[`../docs/INTELLIGENCE_SERVICE.md`](file:///S:/Raahnumah/docs/INTELLIGENCE_SERVICE.md).

Every request/response example is in `../docs/API_DOCUMENTATION.md`.

---

## 8. Testing

The smoke suite boots its own server on port `5099`, runs 70 checks, then shuts
it down. Additional short-lived servers verify the auth rate limiter and the
graceful `503` when `INTELLIGENCE_URL` points at a dead port. Feedback-analysis
and intelligence-proxy checks run when the Python service answers `/health`;
otherwise they print a `SKIP` line rather than being reported as passes.

```bash
npm run db:init
npm run test:api
```

Expected result:

```
...
PASS Authentication routes are rate limited

All API smoke tests passed.
```

The suite covers:

- public listing, search, category/district/education/deadline/featured filters and sorting
- draft visibility rules, SQL-injection-shaped search returning zero rows
- registration, duplicate email, role-escalation rejection, login failures
- password change and reversal
- 401/403 guards, cross-student isolation, CORS allow/deny
- profile/skills/settings updates
- applications, duplicate apply, checklist and notes updates, invalid status transitions
- saved toggle/clear and notifications
- eligibility, matching, checklist and skill-gap proxy results
- intelligence proxy rejecting anonymous/admin callers and surviving an outage
- feedback submission, rating validation, per-student history, admin-only analytics, identity-free payloads
- admin dashboard, student list, application review, opportunity CRUD + publish/unpublish
- source verification propagation
- structured 404, malformed JSON, no SQL or secret leakage
- auth rate limiting

---

## 9. Connecting the React frontend

The frontend contains a service layer (`frontend/src/services/api.js`). Live API
mode is the default: mock data is used only when `VITE_USE_MOCK=true`.

1. Start the backend on `http://localhost:5000`.
2. Create `frontend/.env` (copy `frontend/.env.example`):

   ```env
   VITE_USE_MOCK=false
   VITE_API_URL=/api
   ```

3. `npm run dev` in `frontend`. Vite proxies `/api` to
   `http://localhost:5000` (configured in `frontend/vite.config.js`).

Successful responses are wrapped in one envelope: `{ success, message, data }`.
`frontend/src/services/api.js` unwraps it once inside `live()`, so pages and
services still receive the same raw arrays and objects that the mock data
returns and do not need to change.

Errors keep the backward-compatible `error` object and add a top-level
`success: false` plus `message`. The axios interceptor already reads
`error.response.data.error`, so existing error handling is unaffected.

See `../docs/API_DOCUMENTATION.md` §8 for the full integration contract and
`../docs/INTEGRATION_REPORT.md` for the executed end-to-end evidence.

---

## 10. Production checklist

- `NODE_ENV=production`, HTTPS terminated in front of the API
- Replace `.env` values; never reuse demo passwords
- Use a dedicated MySQL user with minimal privileges
- Connect the Vercel backend project to a **private** Blob store for student documents; Vercel supplies the OIDC credentials and store ID
- Rotate `JWT_SECRET`; monitor 401 rates
- Set `CORS_ORIGIN` to the real frontend domain(s)
- Schedule database backups; run schema changes as reviewed migrations
- Remove or disable the seeded demo accounts

Document uploads use local filesystem storage during local development. On
Vercel they use private Blob storage; do not connect a public store for student
documents. If no store is connected, uploads return
`503 DOCUMENT_STORAGE_UNAVAILABLE` rather than attempting to write to the
deployment filesystem.
