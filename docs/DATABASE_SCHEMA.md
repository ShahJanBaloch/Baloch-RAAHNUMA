# Raah-E-Youth Portal Database Design — Module 3A

MySQL 8.0+ · InnoDB · `utf8mb4_unicode_ci` · one schema shared by the Node.js API
and the Python intelligence service.

**Source of truth:** [`backend/database/schema.sql`](../backend/database/schema.sql)
**Seed data:** [`backend/database/seed.sql`](../backend/database/seed.sql)
**Upgrade script for pre-3A databases:** [`backend/database/migrations/001_module3a.sql`](../backend/database/migrations/001_module3a.sql)

---

## 1. Design goals

| Goal | How it is met |
| --- | --- |
| Normalized core | Students, profiles, skills and applications are separate tables joined by foreign keys; no repeated student data in applications |
| One database for both services | The Python service connects to the same tables; there is no Python-only copy or view layer |
| Fast public listing queries | Education, experience and skills used for filtering stay on `opportunities` / `opportunity_skills`; slower, richer checks live in `eligibility_rules` |
| Clear referential rules | Student-owned rows cascade; reference links (`created_by`, `source_id`, `verified_by`) use `SET NULL`; the verification audit log survives deletions |
| No duplicate activity | Unique keys prevent duplicate applications, saves, skill links and document types |
| Demo data is obvious | `opportunities.is_demo` defaults to `1`; seeded listings are marked and documented as demonstration data |

Every table uses a primary key. Every foreign key is indexed (MySQL creates the
index automatically when no suitable one exists). Timestamps use
`DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP` with
`ON UPDATE CURRENT_TIMESTAMP` where mutable.

---

## 2. Environment and defaults

| Setting | Value |
| --- | --- |
| Server | MySQL 8.0.16 or newer (CHECK constraints are enforced from 8.0.16) |
| Hosted option | Aiven for MySQL (TLS required; see §12) |
| Engine / charset | `InnoDB` / `utf8mb4` + `utf8mb4_unicode_ci` |
| ID strategy | `BIGINT UNSIGNED AUTO_INCREMENT` for transactional tables; natural `VARCHAR` ids for curated source portals |
| Money / grades | `DECIMAL` only — CGPA is `DECIMAL(3,2)` |
| Deadlines | `DATE` for listing deadlines; `DATETIME` for scheduled reminders and audit timestamps |
| Fixed values | `ENUM` for roles, categories, statuses, reminder channels |
| Driver | `mysql2/promise` (Node) with parameterized queries; any MySQL 8 driver in Python |

---

## 3. ER diagram

```mermaid
erDiagram
  USERS ||--o| STUDENT_PROFILES : "has one"
  USERS ||--o{ STUDENT_SKILLS : "holds"
  SKILLS ||--o{ STUDENT_SKILLS : "linked by"
  USERS ||--o{ STUDENT_INTERESTS : "lists"
  USERS ||--o{ SAVED_OPPORTUNITIES : "saves"
  OPPORTUNITIES ||--o{ SAVED_OPPORTUNITIES : "saved in"
  USERS ||--o{ APPLICATIONS : "files"
  OPPORTUNITIES ||--o{ APPLICATIONS : "receives"
  APPLICATIONS ||--o{ APPLICATION_DOCUMENTS : "requires"
  OPPORTUNITY_SOURCES ||--o{ OPPORTUNITIES : "publishes"
  OPPORTUNITIES ||--o{ OPPORTUNITY_SKILLS : "requires"
  OPPORTUNITIES ||--o{ OPPORTUNITY_TAGS : "tagged"
  OPPORTUNITIES ||--o| ELIGIBILITY_RULES : "constrained by"
  USERS ||--o{ REMINDERS : "receives"
  OPPORTUNITIES ||--o{ REMINDERS : "scheduled for"
  APPLICATIONS ||--o{ REMINDERS : "about"
  USERS ||--o{ NOTIFICATIONS : "receives"
  USERS ||--o{ VERIFICATION_LOGS : "acts in"
  OPPORTUNITY_SOURCES ||--o{ VERIFICATION_LOGS : "audited (no FK)"
  OPPORTUNITIES ||--o{ VERIFICATION_LOGS : "audited (no FK)"

  USERS {
    BIGINT id PK
    VARCHAR email UK
    VARCHAR password_hash
    ENUM role
    TINYINT is_active
  }
  STUDENT_PROFILES {
    BIGINT user_id PK
    ENUM education_level
    DECIMAL cgpa
    SMALLINT experience_years
  }
  OPPORTUNITIES {
    BIGINT id PK
    VARCHAR title
    ENUM category
    ENUM education_level
    DATE deadline
    ENUM status
    TINYINT is_demo
    VARCHAR source_id FK
  }
  ELIGIBILITY_RULES {
    BIGINT opportunity_id PK
    DECIMAL min_cgpa
    SMALLINT max_age
    JSON extra_requirements
  }
  APPLICATIONS {
    BIGINT id PK
    BIGINT student_id FK
    BIGINT opportunity_id FK
    ENUM status
    DATE applied_at
  }
  APPLICATION_DOCUMENTS {
    BIGINT id PK
    BIGINT application_id FK
    VARCHAR document_type
    TINYINT is_submitted
    TINYINT verified
  }
  REMINDERS {
    BIGINT id PK
    BIGINT student_id FK
    BIGINT opportunity_id FK
    DATETIME remind_at
    ENUM status
  }
  VERIFICATION_LOGS {
    BIGINT id PK
    ENUM entity_type
    VARCHAR entity_id
    BIGINT actor_id FK
    JSON details
  }
```

---

## 4. Table catalog

Module 3A requires eleven tables. Six supporting tables already serve the live
API and are kept in the same schema (the Python service can read them all).

| # | Table | Purpose | Required by 3A |
| --- | --- | --- | --- |
| 1 | `users` | Accounts, role, password hash, login state | Yes |
| 2 | `student_profiles` | Academic and contact profile, CGPA, notification flags | Yes |
| 3 | `opportunities` | Listings with category, eligibility basics, status, demo flag | Yes |
| 4 | `eligibility_rules` | Extra per-listing criteria (CGPA, age, domicile, JSON extras) | Yes |
| 5 | `saved_opportunities` | Student shortlist (many-to-many) | Yes |
| 6 | `applications` | Application tracking with status workflow | Yes |
| 7 | `application_documents` | Per-application document list, submission and verification state | Yes |
| 8 | `skills` | Normalized skill dictionary | Yes |
| 9 | `student_skills` | Student ↔ skill link | Yes |
| 10 | `reminders` | Scheduled email/SMS/in-app deadline reminders | Yes |
| 11 | `verification_logs` | Append-only audit of source/listing verification | Yes |
| 12 | `opportunity_sources` | Curated official portals | Supporting |
| 13 | `opportunity_skills` | Listing ↔ required skill (name) | Supporting |
| 14 | `opportunity_tags` | Free-text listing tags | Supporting |
| 15 | `student_interests` | Student interest tags | Supporting |
| 16 | `notifications` | In-app notification inbox | Supporting |
| 17 | `opportunity_documents` | Documents a listing requires from every applicant | Supporting (Module 4A) |
| 18 | `feedback_submissions` | Voluntary, anonymous product feedback and ratings | Module 7A |

The pre-3A `application_checklist` table has been replaced by
`application_documents`; migration 001 copies its rows and drops it.
Module 4A added research-provenance columns to `opportunities`, two numeric
criteria to `eligibility_rules`, and the `opportunity_documents` table
(migration 002). Module 4D added `application_documents.is_required`
(migration 003) so a generated checklist can distinguish mandatory documents
from optional ones without overloading `is_submitted`. Module 7A added
`feedback_submissions` (migration 004).

Row counts after `npm run db:init` (seed only):

```
users 3 · student_profiles 2 · opportunities 25 · opportunity_sources 22
applications 5 · application_documents 17 · eligibility_rules 6 · reminders 5
skills 32 · verification_logs 4
```

---

## 5. Table reference

The full DDL is in `schema.sql`. Below: keys, constraints and intent.

### 5.1 `users`

- **PK** `id`; **unique** `email` (collation makes it case-insensitive).
- `password_hash` stores bcrypt hashes only — never plain text.
- `role ENUM('student','admin')`; authorization always reads this column, never
  a role sent by the client.
- `is_active` allows disabling an account without deleting history.
- `last_login_at` is updated on successful login.

### 5.2 `student_profiles`

- **PK/FK** `user_id → users.id ON DELETE CASCADE` (one profile per student).
- `education_level ENUM('Matric','Intermediate','Bachelor','Master','Any')`.
- `cgpa DECIMAL(3,2) NULL` with `CHECK (cgpa BETWEEN 0.00 AND 4.00)`.
  Decimal keeps 3.42 exact; `FLOAT` would introduce rounding.
- Notification preferences (`email_updates`, `deadline_reminders`,
  `weekly_digest`, `sms_alerts`) live here because they are 1:1 with the student.

### 5.3 `opportunities`

- **PK** `id`; **FK** `source_id → opportunity_sources.id ON DELETE SET NULL`,
  `created_by → users.id ON DELETE SET NULL`.
- `category` and `education_level` are ENUMs; `status ENUM('draft','published','archived')`.
- `deadline DATE NULL` (some portals have rolling deadlines).
- `source_verified` / `last_verified_at` mirror the source's verification state.
- `is_demo TINYINT(1) NOT NULL DEFAULT 1` marks demonstration data.
- Indexes: `status`, `category`, `district`, `deadline`, `posted_at`, and
  `(status, deadline)` for the common "published and closing soon" query.

Module 4A research-provenance columns:

- `geographic_scope VARCHAR(200) NULL` — human-readable eligibility area
  ("Balochistan", "Pakistan", "International"); `district` stays for a single
  named district.
- `opens_at DATE NULL` — application opening date; separate from `deadline DATE`.
- `application_url VARCHAR(500) NULL` — the form/apply link when it differs from
  the information page in `source_url`.
- `application_procedure TEXT NULL` — the exact steps the provider publishes.
- `verification_status ENUM('unverified','pending_review','verified','rejected','expired')`
  — the research review state (see §10).
- `source_checked_on DATE NULL` — the calendar date a human read the original
  source. Distinct from `last_verified_at` (an audit timestamp).
- `research_ref VARCHAR(80) NULL` with `UNIQUE uq_opportunities_research_ref` —
  stable import key (`beef-cmspp`), so re-running the importer updates in place
  instead of duplicating.
- Index `idx_opportunities_verification (verification_status)` powers the admin
  review queue.

### 5.4 `eligibility_rules`

- **PK/FK** `opportunity_id → opportunities.id ON DELETE CASCADE` (1:1, optional).
- Adds criteria that are too slow or too variable for list filtering:
  `min_cgpa`, `max_age`, `gender`, `domicile_district`, `requires_cnic`,
  `requires_domicile`, `extra_requirements JSON`, `notes`.
- Module 4A additions: `min_age SMALLINT UNSIGNED NULL` (lower bound, e.g. "18–28
  years") and `min_percentage DECIMAL(5,2) NULL` for programmes that state a
  percentage instead of a CGPA. Only store a value the provider actually
  publishes; leave `NULL` when the source is silent — absence of a column value
  means "not published", not "no requirement".
- Core filtering stays on `opportunities.education_level`,
  `min_experience_years` and `opportunity_skills` — this avoids duplicating the
  three hot columns and keeps the public list query index-friendly.
- CHECKs: CGPA 0–4.00, age 14–80, min age 10–80, percentage 0–100,
  `JSON_VALID(extra_requirements)`.

### 5.5 `skills` and `student_skills`

- `skills.name` is unique; `student_skills` has composite **PK**
  `(student_id, skill_id)` and cascades on both parents.
- Skills are shared reference data; deleting a skill removes the links, not the
  students.

### 5.6 `saved_opportunities`

- Composite **PK** `(student_id, opportunity_id)` prevents duplicate saves.
- `saved_at` records ordering; both FKs cascade.

### 5.7 `applications`

- **PK** `id`; **unique** `(student_id, opportunity_id)` — a student can track a
  listing only once (the API returns the existing record).
- `status ENUM('Draft','Submitted','Under Review','Shortlisted','Accepted','Rejected','Withdrawn')`.
  Students may set only `Submitted`/`Withdrawn`; final states are admin-only.
- `applied_at DATE`; both FKs cascade. Indexes on `status` and `opportunity_id`.

### 5.8 `application_documents`

- Replaces the old boolean `application_checklist` table (migration 001 copies
  existing flags).
- **Unique** `(application_id, document_type)`; **FK** `application_id → applications.id ON DELETE CASCADE`.
- `is_submitted` is the student-facing completion flag. `is_required`
  (default `1`, migration 003) records whether the provider marks the document
  as mandatory; the checklist engine writes it through
  `POST /student/applications/:id/checklist`.
- `file_url`, `file_name`,
  `mime_type`, `file_size_bytes` describe an uploaded artifact when one exists.
- `verified`, `verified_by → users.id ON DELETE SET NULL`, `verified_at` record
  admin review of a document.
- The API still returns the familiar `checklist: { "Resume": true }` object; it
  is projected from `document_type` + `is_submitted`.

### 5.9 `reminders`

- **PK** `id`; **FKs** student, opportunity and application — all cascade.
- `CHECK (opportunity_id IS NOT NULL OR application_id IS NOT NULL)` requires a target.
- `channel ENUM('email','sms','in_app','push')`,
  `status ENUM('scheduled','sent','cancelled','failed')`, `remind_at DATETIME`, `sent_at DATETIME NULL`.
- `UNIQUE (student_id, opportunity_id, channel, remind_at)` suppresses duplicate
  scheduled reminders (application-only reminders rely on application id semantics;
  MySQL treats NULLs as distinct, which is intentional for flexible targets).
- `(status, remind_at)` is the worker index: the intelligence service claims due
  rows with `FOR UPDATE SKIP LOCKED`, then marks them `sent`/`failed`.

### 5.10 `verification_logs`

- Append-only audit trail. **PK** `id`; **FK** `actor_id → users.id ON DELETE SET NULL`.
- `entity_type ENUM('opportunity','source')` + `entity_id VARCHAR(64)` +
  `entity_label` snapshot. Polymorphic by design: the log must survive deletion
  of the source or listing, so no FK is declared on `entity_id`.
- `action ENUM('created','updated','verified','unverified','archived','pending_review','rejected','expired')`
  (the last three added in Module 4A), `previous_verified`, `new_verified`,
  `details JSON` (free-form context such as affected opportunity count or trigger).
- Module 4A writes also come from `scripts/import-research.js`, which logs the
  trigger `research-import` only when the review state or check date actually
  changes — re-importing an unchanged file adds no rows.
- Indexes: `(entity_type, entity_id, created_at)`, `(actor_id, created_at)`, `created_at`.

### 5.11 Supporting tables

- `opportunity_sources`: curated portals; natural `VARCHAR(40)` PK; `verified` flag.
- `opportunity_skills` / `opportunity_tags`: composite PK `(opportunity_id, value)`, cascade with the listing.
- `student_interests`: composite PK `(student_id, interest)`, cascade with the student.
- `notifications`: in-app inbox, `(student_id, is_read)` index, cascade with the student.

### 5.12 `feedback_submissions` (Module 7A)

- **PK** `id BIGINT UNSIGNED AUTO_INCREMENT`.
- `student_id BIGINT UNSIGNED NULL` → **FK** `users.id ON DELETE SET NULL`:
  feedback is retained after an account is deleted, but becomes fully anonymous.
- Ratings: `overall_rating`, `finding_ease`, `eligibility_clarity`,
  `checklist_usefulness` — all `TINYINT UNSIGNED` with named
  `CHECK (… BETWEEN 1 AND 5)` constraints.
- `most_useful_feature VARCHAR(120) NOT NULL`; `main_difficulty` and
  `suggestions` are nullable `VARCHAR(1000)`.
- `created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`; indexes on
  `created_at` and `student_id` for admin aggregates.
- The application deliberately stores no name, email, phone or CNIC. Admin
  read paths never select `student_id`; the Python payload carries only
  ratings, the feature, free text and a date.

Verified on the local MySQL instance:

```sql
SELECT delete_rule FROM information_schema.referential_constraints
WHERE constraint_schema = DATABASE()
  AND table_name = 'feedback_submissions';   -- SET NULL
```

---

## 6. Referential actions

| Parent deleted | Child | Action | Why |
| --- | --- | --- | --- |
| `users` | `student_profiles`, `student_skills`, `student_interests`, `saved_opportunities`, `applications`, `notifications`, `reminders` | `CASCADE` | Student-owned data has no meaning without the account |
| `users` | `opportunities.created_by` | `SET NULL` | Listings are institutional content and must survive an admin leaving |
| `users` | `application_documents.verified_by`, `verification_logs.actor_id` | `SET NULL` | Audit trail keeps the event, loses the actor reference |
| `opportunities` | `opportunity_skills`, `opportunity_tags`, `eligibility_rules`, `saved_opportunities`, `applications`, `reminders` | `CASCADE` | Child rows describe that listing only |
| `applications` | `application_documents`, `reminders` | `CASCADE` | Documents and reminders belong to the application |
| `opportunity_sources` | `opportunities.source_id` | `SET NULL` | A removed portal must not delete verified listings |
| `skills` | `student_skills` | `CASCADE` | Removing a dictionary entry removes links |
| any entity | `verification_logs` | no FK | Audit rows are immutable history |

Deleting an opportunity therefore deletes related applications and documents.
That is the documented API contract (`DELETE /opportunities/:id`); if history
must be preserved, archive the listing (`status = 'archived'`) instead.

---

## 7. Duplicate prevention and uniqueness

| Rule | Constraint |
| --- | --- |
| One account per email | `users.uq_users_email` |
| One profile per student | `student_profiles` PK on `user_id` |
| One application per student per listing | `applications.uq_applications_student_opportunity` |
| One save per student per listing | `saved_opportunities` composite PK |
| No repeated skill per student | `student_skills` composite PK; `skills.uq_skills_name` |
| No repeated document type per application | `application_documents.uq_application_document` |
| No duplicate scheduled reminder | `reminders.uq_reminder_dedupe` |
| No duplicate required skill/tag on a listing | composite PKs on `opportunity_skills` / `opportunity_tags` |

---

## 8. JSON usage

JSON is used only where the shape genuinely varies:

| Column | Why JSON | Guard |
| --- | --- | --- |
| `eligibility_rules.extra_requirements` | Different programmes need different one-off criteria (publication count, team size, pitch deck) without schema churn | `CHECK (JSON_VALID(...))`; keys documented per programme |
| `verification_logs.details` | Audit context differs per action (affected rows, trigger, previous values) | `CHECK (JSON_VALID(...))` |

Stable, queried attributes (status, category, CGPA, deadlines, skills) are
normal columns with indexes — never JSON.

---

## 9. Transactions

Multi-table writes run inside `withTransaction()` in
[`backend/src/config/db.js`](../backend/src/config/db.js), which commits on
success and rolls back on any error:

| Operation | Tables written |
| --- | --- |
| Register | `users` + `student_profiles` + `notifications` |
| Create/update opportunity | `opportunities` + `opportunity_skills` + `opportunity_tags` + `verification_logs` |
| Start application | `applications` + default `application_documents` |
| Update application | `applications` + `application_documents` |
| Save/unsave opportunity | `saved_opportunities` (existence check + insert/delete) |
| Verify source portal | `opportunity_sources` + linked `opportunities` + `verification_logs` |

The Python service should follow the same rule: reminders claiming
(`SELECT … FOR UPDATE SKIP LOCKED` + status update) and any multi-row
verification updates must be transactional.

---

## 10. Seed data and demo marking

`seed.sql` loads 25 realistic opportunities across jobs, scholarships,
internships, training, fellowships and competitions, plus 22 official source
portals, 32 skills, 5 applications, 17 document rows, 6 eligibility rules,
5 reminders and 4 audit logs.

**All seeded listings are demonstration records.** The notice at the top of
`seed.sql` states this, and `opportunities.is_demo` defaults to `1`. The
`source_verified` flag means the *portal* was checked; it does not certify the
listing text, deadline or quota.

To publish a listing verified against the official source:

```sql
UPDATE opportunities
SET is_demo = 0, source_verified = 1, last_verified_at = NOW()
WHERE id = ?;
```

The API does not expose `is_demo` yet; it is available to the admin tooling and
the Python service for filtering or reporting.

Seed accounts (passwords hashed by `db:init`, never stored in the seed file):

| Email | Role | Password |
| --- | --- | --- |
| `student@raahnumah.pk` | student | `student123` |
| `sana@example.com` | student | `student123` |
| `admin@raahnumah.pk` | admin | `admin123` |

Replace or disable these before any public deployment.

---

## 11. Sample records

Captured from a freshly seeded database.

**`student_profiles`**

```
+---------+--------+----------+-----------------+------+----------------------+-----------------+
| user_id | city   | district | education_level | cgpa | field_of_study       | graduation_year |
+---------+--------+----------+-----------------+------+----------------------+-----------------+
|       1 | Quetta | Quetta   | Bachelor        | 3.42 | Computer Science     |            2026 |
|       3 | Gwadar | Gwadar   | Bachelor        | 3.10 | Software Engineering |            2025 |
+---------+--------+----------+-----------------+------+----------------------+-----------------+
```

**`eligibility_rules`**

```
+----------------+----------+---------+--------+---------------+-------------------+-----------------------------------------------------------------------+
| opportunity_id | min_cgpa | max_age | gender | requires_cnic | requires_domicile | extra_requirements                                                    |
+----------------+----------+---------+--------+---------------+-------------------+-----------------------------------------------------------------------+
|              5 |     2.50 |      30 | Any    |             1 |                 1 | NULL                                                                  |
|              8 |     3.00 |      35 | Any    |             1 |                 0 | NULL                                                                  |
|             21 |     3.20 |      40 | Any    |             0 |                 0 | {"min_publications": 1, "prototype_required": true}                   |
|             22 |     NULL |    NULL | Any    |             0 |                 0 | {"team_size_max": 5, "team_size_min": 2, "pitch_deck_required": true} |
+----------------+----------+---------+--------+---------------+-------------------+-----------------------------------------------------------------------+
```

**`application_documents` (application 5001)**

```
+----+----------------+---------------+--------------+----------+-------------+
| id | application_id | document_type | is_submitted | verified | verified_by |
+----+----------------+---------------+--------------+----------+-------------+
|  1 |           5001 | Resume        |            1 |        1 |           2 |
|  2 |           5001 | Transcript    |            1 |        1 |           2 |
|  3 |           5001 | Cover Letter  |            0 |        0 |        NULL |
|  4 |           5001 | CNIC Copy     |            1 |        1 |           2 |
+----+----------------+---------------+--------------+----------+-------------+
```

**`reminders`**

```
+----+------------+----------------+----------------+---------+---------------------+-----------+
| id | student_id | opportunity_id | application_id | channel | remind_at           | status    |
+----+------------+----------------+----------------+---------+---------------------+-----------+
|  1 |          1 |              5 |           5001 | email   | 2027-01-24 09:00:00 | scheduled |
|  2 |          1 |             12 |           5003 | in_app  | 2026-12-06 09:00:00 | scheduled |
|  3 |          1 |             15 |           5002 | email   | 2026-12-29 09:00:00 | sent      |
|  4 |          1 |             22 |           5004 | sms     | 2026-12-04 09:00:00 | cancelled |
|  5 |          3 |           NULL |           5005 | email   | 2026-11-24 09:00:00 | sent      |
+----+------------+----------------+----------------+---------+---------------------+-----------+
```

**`verification_logs`**

```
+----+-------------+-----------+----------+------------+-------------------+--------------+
| id | entity_type | entity_id | actor_id | action     | previous_verified | new_verified |
+----+-------------+-----------+----------+------------+-------------------+--------------+
|  1 | source      | njp       |        2 | verified   |                 0 |            1 |
|  2 | source      | navttc    |        2 | verified   |                 0 |            1 |
|  3 | opportunity | 5         |        2 | verified   |                 0 |            1 |
|  4 | opportunity | 12        |        2 | verified   |                 0 |            1 |
+----+-------------+-----------+----------+------------+-------------------+--------------+
```

---

## 12. Connection instructions

### 12.1 Local MySQL

```bash
mysql -h 127.0.0.1 -P 3306 -u root -p \
  -e "CREATE DATABASE raahnumah CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

`backend/.env`:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=raahnumah_app
DB_PASSWORD=<local password>
DB_NAME=raahnumah
DB_CONNECTION_LIMIT=10
DB_SSL=false
```

Then:

```bash
cd backend
npm install
npm run db:init     # schema + demo users + seed
npm run dev
```

`db:init` is safe on an existing database for lookup/seed rows, but it only
creates missing tables — run migration 001 first when upgrading a pre-3A
database (§13).

### 12.2 Aiven for MySQL (TLS)

1. In the Aiven console open the MySQL service → **Overview**. Note the
   **host**, **port**, **user** (`avnadmin`), **password** and default
   database (`defaultdb`).
2. Download the **CA certificate** (Aiven console → *CA certificate*), e.g.
   `C:/certs/aiven-ca.pem`.
3. Create the application database and a least-privilege user (Aiven web shell
   or `mysql` with `--ssl-mode=REQUIRED`):

   ```sql
   CREATE DATABASE raahnumah CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'raahnumah_app'@'%' IDENTIFIED BY '<strong-password>';
   GRANT SELECT, INSERT, UPDATE, DELETE ON raahnumah.* TO 'raahnumah_app'@'%';
   -- DDL user for `npm run db:init` only:
   -- GRANT CREATE, ALTER, DROP, INDEX, REFERENCES ON raahnumah.* TO 'raahnumah_admin'@'%';
   ```

4. `backend/.env`:

   ```env
   DB_HOST=mysql-xxxxxxxxxxxx.aivencloud.com
   DB_PORT=12345
   DB_USER=raahnumah_admin
   DB_PASSWORD=<strong-password>
   DB_NAME=raahnumah
   DB_CONNECTION_LIMIT=10
   DB_SSL=true
   DB_SSL_CA_PATH=C:/certs/aiven-ca.pem
   DB_SSL_REJECT_UNAUTHORIZED=true
   ```

5. Apply schema and seed:

   ```bash
   cd backend
   npm run db:init
   ```

   Or with the CLI:

   ```bash
   mysql --host mysql-xxxx.aivencloud.com --port 12345 --user raahnumah_admin \
     --password --ssl-mode=VERIFY_CA --ssl-ca=C:/certs/aiven-ca.pem raahnumah \
     < database/migrations/001_module3a.sql   # only for pre-3A databases
   ```

6. After initialisation, switch `DB_USER`/`DB_PASSWORD` to the least-privilege
   application user. Keep `DB_SSL=true`; Aiven rejects unencrypted connections.

How it is wired in Node:

```js
// src/config/db.js
const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  ssl: sslOptions(),          // undefined when DB_SSL=false
  // ...
});
```

`src/config/mysqlSsl.js` reads `DB_SSL`, `DB_SSL_CA_PATH` and
`DB_SSL_REJECT_UNAUTHORIZED`. The same options are used by `scripts/init-db.js`,
so seeding works over TLS too. `.env.example` documents all three variables.

### 12.3 Python intelligence service

The Python service uses the **same database and user model** — no separate
schema:

```env
RAAHNUMA_DB_HOST=mysql-xxxxxxxxxxxx.aivencloud.com
RAAHNUMA_DB_PORT=12345
RAAHNUMA_DB_NAME=raahnumah
RAAHNUMA_DB_USER=raahnumah_ml        # SELECT-only by default
RAAHNUMA_DB_PASSWORD=<strong-password>
RAAHNUMA_DB_SSL_CA=/etc/ssl/aiven-ca.pem
```

```python
# mysql-connector-python
import mysql.connector

cnx = mysql.connector.connect(
    host=..., port=..., user=..., password=..., database="raahnumah",
    ssl_ca="/etc/ssl/aiven-ca.pem",
    ssl_verify_cert=True,
    ssl_verify_identity=True,
)
```

```python
# SQLAlchemy + PyMySQL
from sqlalchemy import create_engine

engine = create_engine(
    "mysql+pymysql://raahnumah_ml:<password>@host:port/raahnumah"
    "?ssl_ca=/etc/ssl/aiven-ca.pem&ssl_verify_cert=true"
)
```

Read-only grant for scoring jobs:

```sql
CREATE USER 'raahnumah_ml'@'%' IDENTIFIED BY '<strong-password>';
GRANT SELECT ON raahnumah.* TO 'raahnumah_ml'@'%';
-- If the service also delivers reminders, add:
-- GRANT UPDATE (status, sent_at) ON raahnumah.reminders TO 'raahnumah_ml'@'%';
```

Claim due reminders without double-processing:

```sql
START TRANSACTION;
SELECT id, student_id, opportunity_id, application_id, channel, message
FROM reminders
WHERE status = 'scheduled' AND remind_at <= NOW()
ORDER BY remind_at
LIMIT 100
FOR UPDATE SKIP LOCKED;
-- send, then:
UPDATE reminders SET status = 'sent', sent_at = NOW() WHERE id IN (...);
COMMIT;
```

### 12.4 Connection checklist

- TLS enabled in production (`DB_SSL=true` + `DB_SSL_CA_PATH`).
- Passwords only in environment variables or a secrets manager; `.env` is git-ignored.
- App user has DML rights only; DDL is reserved for migrations.
- `DB_CONNECTION_LIMIT` sized below the Aiven connection cap; Python uses its own pool.
- `dateStrings: true` and `decimalNumbers: true` in mysql2 so `DATE`/`DATETIME`
  and `DECIMAL` values keep the shapes the API documents.

---

## 13. Migrations and change policy

- `schema.sql` is the target structure for fresh databases and is idempotent
  (`CREATE TABLE IF NOT EXISTS`).
- Existing databases upgrade with numbered scripts in `database/migrations/`.
  `001_module3a.sql` adds `cgpa`, `is_demo`, `eligibility_rules`, `reminders`,
  `verification_logs`, converts `application_checklist` into
  `application_documents` (copying values), and drops the old table. Run it
  **once**.
- `002_module4a.sql`, `003_module4d_checklist.sql` and
  `004_module7a_feedback.sql` are additive and idempotent
  (`CREATE TABLE IF NOT EXISTS` / guard clauses).
  `004` creates `feedback_submissions` with its CHECK constraints and index.
- Schema changes never edit an applied migration; add the next number.
- MySQL 8 DDL is atomic per statement, but data backfills should still run in a
  transaction and be re-runnable.
- The Python service must be deployed against the same schema version; keep a
  `schema_version` note in release docs until a migration table is introduced.

---

## 14. Verification queries

```sql
-- 1. Every required table exists
SELECT table_name
FROM information_schema.tables
WHERE table_schema = DATABASE()
ORDER BY table_name;

-- 2. All foreign keys and their delete rules
SELECT table_name, constraint_name, referenced_table_name,
       delete_rule, update_rule
FROM information_schema.referential_constraints
WHERE constraint_schema = DATABASE()
ORDER BY table_name;

-- 3. Demo listings still awaiting human verification
SELECT COUNT(*) AS demo_listings FROM opportunities WHERE is_demo = 1;

-- 4. Duplicate-application guard
SELECT student_id, opportunity_id, COUNT(*) AS n
FROM applications
GROUP BY student_id, opportunity_id
HAVING n > 1;   -- must return zero rows

-- 5. Reminder queue health
SELECT status, COUNT(*) FROM reminders GROUP BY status;
```