#!/usr/bin/env node
// scripts/import-research.js
// Imports research/verified_opportunities.json into the database.
//
//   npm run db:research            apply the file
//   npm run db:research -- --dry-run
//   npm run db:research -- --file ../research/verified_opportunities.json
//
// Rules enforced here, not just documented:
//   * a record can only be marked `verified` when it carries both the original
//     source URL and the date that source was checked (not a future date);
//   * a verified record must not carry isDemo=true;
//   * re-running the same file updates the same row (matched on research_ref)
//     and does not duplicate eligibility, documents, skills or audit rows.
const fs = require('fs');
const path = require('path');
const { pool, withTransaction } = require('../src/config/db');

const CATEGORIES = ['Scholarship', 'Internship', 'Fellowship', 'Training', 'Job', 'Competition'];
const EDUCATION_LEVELS = ['Matric', 'Intermediate', 'Bachelor', 'Master', 'Any'];
const PUBLICATION_STATUSES = ['draft', 'published', 'archived'];
const VERIFICATION_STATUSES = ['unverified', 'pending_review', 'verified', 'rejected', 'expired'];

const ACTION_BY_STATUS = {
  unverified: 'unverified',
  pending_review: 'pending_review',
  verified: 'verified',
  rejected: 'rejected',
  expired: 'expired',
};

const DEFAULT_FILE = path.resolve(__dirname, '../../research/verified_opportunities.json');

function parseArgs(argv) {
  const options = { dryRun: false, file: DEFAULT_FILE };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--file') options.file = path.resolve(argv[++i] || '');
    else if (arg.startsWith('--file=')) options.file = path.resolve(arg.slice(7));
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/import-research.js [--dry-run] [--file <path>]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

const isIsoDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

function fail(ref, message) {
  throw new Error(`[${ref || 'file'}] ${message}`);
}

function validateRecord(record, seenRefs) {
  const ref = record.researchRef;
  if (!ref || !/^[a-z0-9][a-z0-9-]{2,79}$/.test(ref)) fail(ref, 'researchRef must be a lowercase slug (3-80 chars).');
  if (seenRefs.has(ref)) fail(ref, 'duplicate researchRef inside the file.');
  seenRefs.add(ref);

  for (const field of ['title', 'organization', 'description', 'sourceUrl', 'sourceCheckedOn', 'verificationStatus']) {
    if (!record[field] || typeof record[field] !== 'string') fail(ref, `missing ${field}.`);
  }
  if (record.title.length < 5) fail(ref, 'title is too short.');
  if (record.description.length < 40) fail(ref, 'description must be at least 40 characters.');
  if (!CATEGORIES.includes(record.category)) fail(ref, `category must be one of ${CATEGORIES.join(', ')}.`);
  if (record.education && !EDUCATION_LEVELS.includes(record.education)) {
    fail(ref, `education must be one of ${EDUCATION_LEVELS.join(', ')}.`);
  }
  if (record.status && !PUBLICATION_STATUSES.includes(record.status)) {
    fail(ref, `status must be one of ${PUBLICATION_STATUSES.join(', ')}.`);
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    fail(ref, `verificationStatus must be one of ${VERIFICATION_STATUSES.join(', ')}.`);
  }
  if (!isIsoDate(record.sourceCheckedOn)) fail(ref, 'sourceCheckedOn must be a YYYY-MM-DD date.');
  if (record.sourceCheckedOn > today()) fail(ref, 'sourceCheckedOn cannot be in the future.');
  for (const field of ['opensAt', 'deadline']) {
    if (record[field] != null && !isIsoDate(record[field])) fail(ref, `${field} must be a YYYY-MM-DD date or null.`);
  }
  if (record.verificationStatus === 'verified' && record.isDemo !== false) {
    fail(ref, 'a verified record cannot be a demo record (set isDemo=false).');
  }
  if (!Array.isArray(record.documents || [])) fail(ref, 'documents must be an array.');
  if (!Array.isArray(record.requiredSkills || [])) fail(ref, 'requiredSkills must be an array.');
  if (!record.eligibility || typeof record.eligibility !== 'object') fail(ref, 'eligibility object is required.');
  for (const field of ['minCgpa', 'minPercentage', 'minAge', 'maxAge']) {
    const value = record.eligibility[field];
    if (value != null && (typeof value !== 'number' || Number.isNaN(value))) fail(ref, `eligibility.${field} must be a number or null.`);
  }
  if (record.eligibility.minCgpa != null && (record.eligibility.minCgpa < 0 || record.eligibility.minCgpa > 4)) {
    fail(ref, 'eligibility.minCgpa must be between 0 and 4.');
  }
  if (record.eligibility.minPercentage != null
    && (record.eligibility.minPercentage < 0 || record.eligibility.minPercentage > 100)) {
    fail(ref, 'eligibility.minPercentage must be between 0 and 100.');
  }
}

async function upsertSource(connection, source) {
  if (!source || !source.id) return;
  await connection.query(
    `INSERT INTO opportunity_sources
       (id, name, operator, url, category, region, description, verified, last_verified_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       operator = VALUES(operator),
       url = VALUES(url),
       category = VALUES(category),
       region = VALUES(region),
       description = VALUES(description),
       verified = GREATEST(verified, VALUES(verified)),
       last_verified_at = IF(VALUES(verified) = 1,
         GREATEST(IFNULL(last_verified_at, '1970-01-01'), IFNULL(VALUES(last_verified_at), '1970-01-01')),
         last_verified_at)`,
    [
      source.id,
      source.name,
      source.operator,
      source.url,
      source.category || 'Scholarship',
      source.region || 'Pakistan',
      source.description || null,
      source.verified ? 1 : 0,
      source.lastVerifiedAt || null,
    ],
  );
}

const OPPORTUNITY_COLUMNS = [
  'title', 'organization', 'description', 'category', 'location', 'district', 'geographic_scope',
  'deadline', 'opens_at', 'education_level', 'source_id', 'source_url', 'application_url',
  'application_procedure', 'source_verified', 'verification_status', 'source_checked_on',
  'last_verified_at', 'status', 'is_demo', 'posted_at', 'research_ref',
];

function opportunityValues(record) {
  const verified = record.verificationStatus === 'verified';
  return [
    record.title,
    record.organization,
    record.description,
    record.category,
    record.location || 'Pakistan',
    record.district || null,
    record.geographicScope || null,
    record.deadline || null,
    record.opensAt || null,
    record.education || 'Any',
    record.source?.id || null,
    record.sourceUrl,
    record.applicationUrl || null,
    record.applicationProcedure || null,
    verified ? 1 : 0,
    record.verificationStatus,
    record.sourceCheckedOn,
    verified ? new Date() : null,
    record.status || 'published',
    record.isDemo === false ? 0 : 1,
    record.postedAt || today(),
    record.researchRef,
  ];
}

async function saveEligibility(connection, opportunityId, eligibility) {
  const extra = {};
  if (Array.isArray(eligibility.unknownCriteria) && eligibility.unknownCriteria.length) {
    extra.unknownCriteria = eligibility.unknownCriteria;
  }
  if (Array.isArray(eligibility.notApplicable) && eligibility.notApplicable.length) {
    extra.notApplicable = eligibility.notApplicable;
  }

  await connection.query(
    `INSERT INTO eligibility_rules
       (opportunity_id, min_age, min_cgpa, min_percentage, max_age, gender, domicile_district,
        requires_cnic, requires_domicile, extra_requirements, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       min_age = VALUES(min_age), min_cgpa = VALUES(min_cgpa), min_percentage = VALUES(min_percentage),
       max_age = VALUES(max_age), gender = VALUES(gender), domicile_district = VALUES(domicile_district),
       requires_cnic = VALUES(requires_cnic), requires_domicile = VALUES(requires_domicile),
       extra_requirements = VALUES(extra_requirements), notes = VALUES(notes)`,
    [
      opportunityId,
      eligibility.minAge ?? null,
      eligibility.minCgpa ?? null,
      eligibility.minPercentage ?? null,
      eligibility.maxAge ?? null,
      eligibility.gender || 'Any',
      eligibility.domicileDistrict || null,
      eligibility.requiresCnic ? 1 : 0,
      eligibility.requiresDomicile ? 1 : 0,
      Object.keys(extra).length ? JSON.stringify(extra) : null,
      eligibility.notes || null,
    ],
  );
}

async function replaceDocuments(connection, opportunityId, documents) {
  await connection.query('DELETE FROM opportunity_documents WHERE opportunity_id = ?', [opportunityId]);
  const rows = (documents || [])
    .filter(doc => doc && doc.name)
    .map(doc => [opportunityId, String(doc.name).slice(0, 150), doc.mandatory === false ? 0 : 1, doc.notes || null]);
  if (rows.length) {
    await connection.query(
      'INSERT INTO opportunity_documents (opportunity_id, document_name, is_mandatory, notes) VALUES ?',
      [rows],
    );
  }
}

async function replaceSkills(connection, opportunityId, skills) {
  await connection.query('DELETE FROM opportunity_skills WHERE opportunity_id = ?', [opportunityId]);
  const unique = [...new Set((skills || []).map(skill => String(skill).trim()).filter(Boolean))];
  if (unique.length) {
    await connection.query('INSERT INTO opportunity_skills (opportunity_id, skill) VALUES ?', [
      unique.map(skill => [opportunityId, skill.slice(0, 80)]),
    ]);
  }
}

async function importRecord(connection, record) {
  await upsertSource(connection, record.source);

  const [existingRows] = await connection.query(
    'SELECT id, verification_status, source_checked_on FROM opportunities WHERE research_ref = ? FOR UPDATE',
    [record.researchRef],
  );
  const existing = existingRows[0];
  const values = opportunityValues(record);

  let opportunityId;
  let action;
  if (existing) {
    opportunityId = Number(existing.id);
    const assignments = OPPORTUNITY_COLUMNS.map(column => `${column} = ?`).join(', ');
    await connection.query(`UPDATE opportunities SET ${assignments} WHERE id = ?`, [...values, opportunityId]);
    action = 'updated';
  } else {
    const [result] = await connection.query(
      `INSERT INTO opportunities (${OPPORTUNITY_COLUMNS.join(', ')}) VALUES (${OPPORTUNITY_COLUMNS.map(() => '?').join(', ')})`,
      values,
    );
    opportunityId = Number(result.insertId);
    action = 'created';
  }

  await saveEligibility(connection, opportunityId, record.eligibility || {});
  await replaceDocuments(connection, opportunityId, record.documents);
  await replaceSkills(connection, opportunityId, record.requiredSkills);

  const previousStatus = existing ? existing.verification_status : null;
  const previousChecked = existing && existing.source_checked_on
    ? String(existing.source_checked_on).slice(0, 10)
    : null;
  if (previousStatus !== record.verificationStatus || previousChecked !== record.sourceCheckedOn) {
    await connection.query(
      `INSERT INTO verification_logs
         (entity_type, entity_id, entity_label, actor_id, action, previous_verified, new_verified, details)
       VALUES ('opportunity', ?, ?, NULL, ?, ?, ?, ?)`,
      [
        String(opportunityId),
        record.title.slice(0, 200),
        ACTION_BY_STATUS[record.verificationStatus],
        previousStatus === 'verified' ? 1 : 0,
        record.verificationStatus === 'verified' ? 1 : 0,
        JSON.stringify({
          trigger: 'research-import',
          researchRef: record.researchRef,
          previousStatus,
          status: record.verificationStatus,
          sourceUrl: record.sourceUrl,
          sourceCheckedOn: record.sourceCheckedOn,
        }),
      ],
    );
  }

  return { opportunityId, action };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(options.file)) throw new Error(`Research file not found: ${options.file}`);

  const payload = JSON.parse(fs.readFileSync(options.file, 'utf8'));
  const records = Array.isArray(payload) ? payload : payload.records;
  if (!Array.isArray(records) || !records.length) throw new Error('The research file contains no records.');

  const seenRefs = new Set();
  records.forEach(record => validateRecord(record, seenRefs));

  console.log(`[research] ${records.length} record(s) from ${options.file}${options.dryRun ? ' (dry run)' : ''}`);

  if (options.dryRun) {
    records.forEach(record => {
      const flag = record.verificationStatus === 'verified' ? 'verified' : record.verificationStatus;
      console.log(`  would import ${record.researchRef} [${flag}] ${record.title}`);
    });
    await pool.end();
    return;
  }

  const summary = { created: 0, updated: 0, verified: 0, expired: 0, pending: 0 };
  for (const record of records) {
    const outcome = await withTransaction(connection => importRecord(connection, record));
    summary[outcome.action] += 1;
    if (record.verificationStatus === 'verified') summary.verified += 1;
    else if (record.verificationStatus === 'expired') summary.expired += 1;
    else summary.pending += 1;
    console.log(`  ${outcome.action.padEnd(7)} #${outcome.opportunityId} ${record.researchRef} [${record.verificationStatus}]`);
  }

  console.log(
    `[research] done — created ${summary.created}, updated ${summary.updated}; `
    + `verified ${summary.verified}, expired ${summary.expired}, other ${summary.pending}`,
  );
  await pool.end();
}

main().catch(async error => {
  console.error(`[research] import failed: ${error.message}`);
  try {
    await pool.end();
  } catch {
    /* pool may already be closed */
  }
  process.exitCode = 1;
});