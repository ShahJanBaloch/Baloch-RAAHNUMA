# Opportunity Research and Verification

Raah-E-Youth Portal publishes scholarships, internships, jobs, fellowships, training
programmes and competitions for young people in Balochistan. A listing is only
trustworthy if a human can point to the exact provider page that supports every
claim. This document defines how records are researched, imported, reviewed and
retired.

Related: [DATABASE_SCHEMA.md](file:///S:/Raahnumah/docs/DATABASE_SCHEMA.md) ·
[API_DOCUMENTATION.md](file:///S:/Raahnumah/docs/API_DOCUMENTATION.md) ·
`research/opportunities_research.csv` · `research/verified_opportunities.json`.

---

## 1. Source hierarchy

Use the highest-ranked source that actually publishes the detail. Lower sources
may help you *find* a programme but never override a higher one.

| Rank | Source | Examples |
| --- | --- | --- |
| 1 | The provider's own official page for this intake | `beef.org.pk`, `hec.gov.pk`, `navttc.gov.pk`, `chevening.org`, `bpsc.gob.pk` |
| 2 | The provider's official notice / advertisement PDF linked from that page | BEEF advertisement PDF, BPSC public notice |
| 3 | A parent ministry or regulator that republishes the same notice | `hec.gov.pk` republishing a Commonwealth call, `balochistan.gov.pk` department notice |
| 4 | A trusted testing or application portal that hosts the employer's own ad | NTS, NJP |
| 5 | Job boards, aggregators, social posts, WhatsApp forwards | Rozee.pk, BrightSpyre, Facebook |

Rank 5 material is **discovery only**. It can never be the `source_url` of a
`verified` record. If only a rank-4/5 page is reachable, the record stays
`pending_review` or `unverified`.

### Priority portals

- HEC Pakistan — `hec.gov.pk`, `scholarship.hec.gov.pk`
- B-TEVTA — `btevta.gob.pk`
- Government of Balochistan — `balochistan.gov.pk` and department sites
- Provincial Youth Affairs — `pmyp.gov.pk` is federal; provincial youth
  directorates publish through `balochistan.gov.pk`
- Universities — `buitms.edu.pk`, `uob.edu.pk`, and the specific campus site
- Official scholarship providers — BEEF, PEEF, Chevening, Commonwealth, Erasmus
- Verified employers / training organisations — only their own careers page

---

## 2. Three independent status axes

Confusing these is the most common way bad data enters the database.

| Axis | Column | Values | Meaning |
| --- | --- | --- | --- |
| Publication | `opportunities.status` | `draft`, `published`, `archived` | Is the listing visible in the product? |
| Portal trust | `opportunities.source_verified` | `0/1` | Is the **portal** an official, trusted domain? |
| Research review | `opportunities.verification_status` | `unverified`, `pending_review`, `verified`, `rejected`, `expired` | Has a human checked **this listing's** details against the source? |

A listing can be `published` while still `pending_review` — that is allowed only
when it is clearly labelled with `is_demo` / the pending badge and carries no
invented specifics. A `verified` listing must satisfy all of:

1. `verification_status = 'verified'`
2. `source_checked_on` is a real date not in the future
3. `source_url` (and `application_url` when one exists) resolve to the provider
4. `is_demo = 0`
5. Every eligibility value was read from the source, or is explicitly `UNKNOWN`

### Review-state transitions

```
unverified ──► pending_review ──► verified ──► expired
     ▲              │                │
     └──────────────┴──► rejected ◄──┘
```

- `unverified` — captured from memory, a forwarded message, or a source we could
  not open. No deadline trust.
- `pending_review` — a source page was read but at least one required field is
  still unconfirmed, or only a lower-ranked source was reachable.
- `verified` — all required fields confirmed on the official page on
  `source_checked_on`.
- `rejected` — the listing is not real, is duplicated, or contradicts the source.
- `expired` — deadline has passed or the provider closed the intake. Keep the row
  for history; never delete it.

The API (`PATCH /api/opportunities/:id/verification`) enforces the evidence
requirements, so this cannot be done by accident.

---

## 3. Evidence standard

A record may be marked `verified` only when a reviewer can answer **yes** to all
of these:

- [ ] I opened the URL in `source_url` myself today and it is the provider's own
      page or an official notice linked from it.
- [ ] The title and organisation on the page match the record.
- [ ] `deadline` (and `opens_at` when published) is copied from the page.
- [ ] `education_level`, `min_cgpa`, `min_percentage`, `min_age`, `max_age`,
      `gender`, `domicile_district`, `requires_cnic`, `requires_domicile` reflect
      **only** what the page states.
- [ ] `geographic_scope` / `districts` match the page's eligibility area.
- [ ] `required_documents` lists only documents the page asks for.
- [ ] `application_url` and `application_procedure` are the provider's own.
- [ ] `source_checked_on` is today's local date (Asia/Karachi).
- [ ] `is_demo = 0`.

If any box is unchecked, the highest status allowed is `pending_review`.

Never:

- copy a deadline from a previous year's page;
- convert "expected in December" into a date;
- fill an empty field with a plausible value;
- mark a record verified because the portal is on the trusted list;
- use a URL shortener, Facebook post, or Google-cached PDF as `source_url`.

---

## 4. Unknown vs not applicable

The engine (Module 4B) treats these differently, so the data must too.

| Situation | CSV token | JSON | DB |
| --- | --- | --- | --- |
| Provider does not publish the criterion | `UNKNOWN (not published)` | `unknownCriteria: ["max_age"]` | column `NULL` + key in `eligibility_rules.extra_requirements.unknownCriteria` |
| Criterion exists but cannot apply (e.g. "age limit" on an open training for all ages, nationality for a domestic scheme) | `NOT APPLICABLE (reason)` | `notApplicable: ["nationality"]` | key in `extra_requirements.notApplicable` |
| Provider publishes "no CGPA requirement" | `0` with note "No minimum stated" | `minCgpa: 0` | `min_cgpa = 0` |
| Provider publishes a value | the value | the value | the value |

Rule of thumb: **`NULL` means "we could not confirm", never "no requirement".**
`min_cgpa = 0` is a positive statement that everyone qualifies on CGPA. Do not
use `0` for an unknown.

---

## 5. Expiry handling

- `isExpired` is computed from `deadline < today` (local date). It is not stored.
- When a deadline passes, move the review state to `expired`; do not archive the
  listing until the next intake replaces it.
- `expired` records remain readable for history but must not be presented as open
  to apply. The frontend shows an "Expired" badge and hides the apply button.
- A new intake gets a **new** `research_ref` (e.g. `beef-cmspp-2028`). Never edit
  an expired record into the new cycle — that destroys the audit trail.
- If a provider extends a deadline, update the record, re-check the source, and
  keep `verification_status = 'verified'` with the new `source_checked_on`.

---

## 6. Research SOP (how the shipped dataset was produced)

1. **Build the candidate list** from the priority portals in §1. Record the
   portal, the page title and the URL before visiting.
2. **Open the original page.** Read it end to end. Save nothing from snippets,
   search results or cached copies.
3. **Capture fields** in `research/opportunities_research.csv` using the exact
   column order:

   ```
   research_ref,title,organization,category,description,geographic_scope,
   districts,education_level,min_cgpa,min_percentage,age_requirement,
   required_skills,application_opens,application_deadline,required_documents,
   application_procedure,application_url,source_url,source_checked_on,
   verification_status,is_demo,notes
   ```

4. **Quote the source** in `notes` — the sentence that states the deadline,
   quota or criterion. This is what a second reviewer checks.
5. **Classify honestly.** If the page is JS-rendered, returns 403/500, or is
   under maintenance, say so in `notes` and use `pending_review` / `unverified`.
   (The shipped dataset contains several such rows: BPSC and FPSC portals were
   unreachable or under maintenance on the check date.)
6. **Validate the CSV.** Every row must have exactly 22 fields. The dataset
   generator asserts this; a manual edit must too.
7. **Promote the fully-researched subset** to
   `research/verified_opportunities.json` with structured eligibility. That file
   is the import source.
8. **Import** with `npm run db:research:dry` first, then `npm run db:research`.
9. **Review in the admin queue** and confirm the badge shown to students.

The shipped snapshot (2026-11-28) contains 36 researched rows: 11 verified,
15 pending review, 8 expired, 2 unverified. The eight complete records in
`verified_opportunities.json` were chosen because each has a reachable official
page that states the deadline and the core eligibility terms.

---

## 7. Importing research records

`backend/scripts/import-research.js` is idempotent and keyed on `research_ref`.

```bash
cd S:/Raahnumah/backend
npm run db:research:dry          # validate + print actions, no writes
npm run db:research              # transactional upsert
npm run db:research -- --file ../../research/verified_opportunities.json
```

The importer refuses the whole file (exit code 1, transaction rolled back) when:

- a `researchRef` is not a slug of 3–80 characters, or is repeated;
- a required string is missing, or `description` is under 40 characters;
- `category`, `education`, `status` or `verificationStatus` is not an allowed enum;
- a date is not `YYYY-MM-DD`, or `sourceCheckedOn` is in the future (local date);
- `verificationStatus = 'verified'` but `isDemo !== false`;
- `minCgpa` is outside 0–4 or `minPercentage` outside 0–100.

What it writes per record: `opportunities` (with `source_verified` and
`last_verified_at` set only when verified, `is_demo = 0` only when
`isDemo === false`), `eligibility_rules` (including `unknownCriteria` /
`notApplicable` inside `extra_requirements`), `opportunity_documents`,
`opportunity_skills` and `opportunity_tags`. A `verification_logs` row is added
only when the review state or check date changed, with trigger `research-import`.

Re-running an unchanged file produces zero new audit rows — this is the proof
that the import is safe to repeat.

---

## 8. Admin verification workflow

The review queue is the public listing endpoint filtered by review state:

```bash
# 1. See what is waiting
curl -s "http://localhost:5000/api/opportunities?verificationStatus=pending_review&status=all" \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# 2. Open the source URL and check every field against §3
#    (a second reviewer should re-check deadline + CGPA/age at minimum)

# 3. Record the decision
curl -s -X PATCH "http://localhost:5000/api/opportunities/27/verification" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "verified",
    "sourceUrl": "https://www.beef.org.pk/scholarships/cmspp",
    "sourceCheckedOn": "2026-11-28",
    "note": "Deadline 2027-04-30 and 50% need-based quota read from the official page."
  }'
```

Response: the updated opportunity. The endpoint:

- rejects `verified` without `sourceUrl` + `sourceCheckedOn`
  (`422 VERIFICATION_REQUIRES_EVIDENCE`);
- rejects a future check date (`422 VERIFICATION_DATE_IN_FUTURE`);
- only `verified` flips `sourceVerified` to `true` and refreshes
  `lastVerifiedAt`;
- always appends a `verification_logs` row with the previous state, new state,
  source URL, check date and note.

To send a record back for more work:

```bash
curl -s -X PATCH ".../api/opportunities/27/verification" \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"status": "pending_review", "note": "Portal shows a new deadline; recheck."}'
```

To retire a closed intake:

```bash
-d '{"status": "expired", "note": "Intake closed 2026-10-20."}'
```

Students cannot call this endpoint (`403 FORBIDDEN_ROLE`); the role is read from
the database on every request.

---

## 9. Demonstration records

Everything loaded by `backend/database/seed.sql` is a demonstration record:
`is_demo = 1`, `verification_status = 'unverified'` unless explicitly researched.
The notice at the top of `seed.sql` says this, and the API returns both flags so
the UI can badge them.

- Demo records may be published for layout and testing.
- Demo records may **never** be marked `verified`.
- Imported research sets `is_demo = 0` only when the JSON record says
  `"isDemo": false`.

The current database after import holds ~25 demo listings plus the researched
subset; the demo count must never shrink silently.

---

## 10. Review cadence

| Record state | Re-check |
| --- | --- |
| `verified`, deadline > 30 days away | every 30 days |
| `verified`, deadline < 30 days away | every 7 days |
| `pending_review` | within 3 working days |
| `expired` | at the next intake |
| Any record whose source returns 404/500 | immediately set `pending_review`, note the failure |

A quick audit query for the weekly review:

```sql
SELECT id, research_ref, title, verification_status, source_checked_on, deadline
FROM opportunities
WHERE verification_status = 'verified'
  AND (source_checked_on IS NULL OR source_checked_on < CURDATE() - INTERVAL 30 DAY)
ORDER BY source_checked_on;
```

---

## 11. Honest limitations

- Portals change without notice; a verified record is only as current as
  `source_checked_on`.
- Some official portals are JavaScript applications or block scripted access.
  Those records stay `pending_review` until a human opens them in a browser.
- Quotas, stipend amounts and district lists often change between intakes. Treat
  them as re-check items, not constants.
- The platform never claims a student will be selected. Verification is about the
  listing's accuracy, not the applicant's chances.