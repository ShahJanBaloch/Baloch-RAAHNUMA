// src/services/opportunityService.js
const { pool, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { mapOpportunity, mapSource } = require('../utils/mappers');

const SELECT_COLUMNS = `
  o.*,
  src.name AS source_name,
  e.opportunity_id AS elig_opportunity_id,
  e.min_cgpa AS elig_min_cgpa,
  e.min_percentage AS elig_min_percentage,
  e.min_age AS elig_min_age,
  e.max_age AS elig_max_age,
  e.gender AS elig_gender,
  e.domicile_district AS elig_domicile_district,
  e.domicile_province AS elig_domicile_province,
  e.eligible_provinces AS elig_eligible_provinces,
  e.eligible_programmes AS elig_eligible_programmes,
  e.semester_min AS elig_semester_min,
  e.semester_max AS elig_semester_max,
  e.requires_cnic AS elig_requires_cnic,
  e.requires_domicile AS elig_requires_domicile,
  e.extra_requirements AS elig_extra_requirements,
  e.other_requirements AS elig_other_requirements,
  (SELECT JSON_ARRAYAGG(JSON_OBJECT('name', doc.document_name, 'mandatory', doc.is_mandatory))
     FROM opportunity_documents doc WHERE doc.opportunity_id = o.id) AS documents_detail,
  (SELECT GROUP_CONCAT(sk.skill ORDER BY sk.skill SEPARATOR '||')
     FROM opportunity_skills sk WHERE sk.opportunity_id = o.id) AS skills,
  (SELECT GROUP_CONCAT(tg.tag ORDER BY tg.tag SEPARATOR '||')
     FROM opportunity_tags tg WHERE tg.opportunity_id = o.id) AS tags
`;
const FROM_CLAUSE = `
  FROM opportunities o
  LEFT JOIN opportunity_sources src ON src.id = o.source_id
  LEFT JOIN eligibility_rules e ON e.opportunity_id = o.id
`;

const SORTS = {
  relevance: 'o.featured DESC, o.posted_at DESC, o.id DESC',
  deadline: 'o.deadline IS NULL ASC, o.deadline ASC, o.posted_at DESC',
  newest: 'o.posted_at DESC, o.id DESC',
  title: 'o.title ASC',
  category: 'o.category ASC, o.title ASC',
};

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const escapeLike = term => `%${String(term).replace(/[\\%_]/g, char => `\\${char}`)}%`;

// JSON_SEARCH treats % and _ as wildcards; escape them for an exact match.
const escapeSameJson = term => String(term).replace(/[\\%_]/g, char => `\\${char}`);

const uniqueList = list => [...new Set((list || []).map(item => item.trim()).filter(Boolean))];

function buildFilters(filters, viewer) {
  const where = [];
  const params = [];
  const isAdmin = viewer?.role === 'admin';

  const requestedStatus = filters.status;
  if (requestedStatus && requestedStatus !== 'all' && !isAdmin && requestedStatus !== 'published') {
    throw ApiError.forbidden('Only admins can view unpublished opportunities.', 'FORBIDDEN_ROLE');
  }
  if (!isAdmin) {
    where.push("o.status = 'published'");
  } else if (requestedStatus && requestedStatus !== 'all') {
    where.push('o.status = ?');
    params.push(requestedStatus);
  }

  if (filters.search) {
    const like = escapeLike(filters.search);
    where.push(`(
      o.title LIKE ? OR o.organization LIKE ? OR o.description LIKE ? OR
      o.location LIKE ? OR o.district LIKE ? OR
      EXISTS (SELECT 1 FROM opportunity_skills sk WHERE sk.opportunity_id = o.id AND sk.skill LIKE ?) OR
      EXISTS (SELECT 1 FROM opportunity_tags tg WHERE tg.opportunity_id = o.id AND tg.tag LIKE ?)
    )`);
    params.push(like, like, like, like, like, like, like);
  }

  if (filters.category) {
    where.push('o.category = ?');
    params.push(filters.category);
  }
  if (filters.province) {
    where.push('o.province = ?');
    params.push(filters.province);
  }
  if (filters.district) {
    where.push('o.district = ?');
    params.push(filters.district);
  }
  if (filters.organization) {
    where.push('o.organization LIKE ?');
    params.push(escapeLike(filters.organization));
  }
  if (filters.programme) {
    where.push("JSON_SEARCH(e.eligible_programmes, 'one', ?) IS NOT NULL");
    params.push(escapeSameJson(filters.programme));
  }
  if (filters.education) {
    where.push('o.education_level = ?');
    params.push(filters.education);
  }
  if (filters.verificationStatus) {
    where.push('o.verification_status = ?');
    params.push(filters.verificationStatus);
  }
  if (filters.featured === true) {
    where.push('o.featured = 1');
  }
  if (filters.recentlyAdded === true) {
    where.push('o.posted_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)');
  }
  if (filters.deadline === 'upcoming' || filters.deadline === 'open') {
    where.push('(o.deadline IS NULL OR o.deadline >= CURDATE())');
  } else if (filters.deadline === 'expired' || filters.deadline === 'closed') {
    where.push('o.deadline IS NOT NULL AND o.deadline < CURDATE()');
  } else if (filters.deadline === 'none') {
    where.push('o.deadline IS NULL');
  }
  if (filters.deadlineBefore) {
    where.push('o.deadline IS NOT NULL AND o.deadline <= ?');
    params.push(filters.deadlineBefore);
  }
  if (filters.deadlineAfter) {
    where.push('o.deadline IS NOT NULL AND o.deadline >= ?');
    params.push(filters.deadlineAfter);
  }

  return {
    clause: where.length ? `WHERE ${where.join(' AND ')}` : '',
    params,
  };
}

async function list(filters, viewer) {
  const { clause, params } = buildFilters(filters, viewer);
  const orderBy = SORTS[filters.sort || 'relevance'] || SORTS.relevance;
  const limit = filters.limit || 100;
  const page = filters.page || 1;
  const offset = (page - 1) * limit;

  const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total ${FROM_CLAUSE} ${clause}`, params);
  const [rows] = await pool.query(
    `SELECT ${SELECT_COLUMNS} ${FROM_CLAUSE} ${clause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return {
    items: rows.map(mapOpportunity),
    total: Number(countRow.total),
    page,
    limit,
  };
}

async function findRow(id, viewer) {
  const [rows] = await pool.query(`SELECT ${SELECT_COLUMNS} ${FROM_CLAUSE} WHERE o.id = ? LIMIT 1`, [id]);
  const row = rows[0];
  if (!row) throw ApiError.notFound('This opportunity could not be found.', 'OPPORTUNITY_NOT_FOUND');

  const isAdmin = viewer?.role === 'admin';
  if (row.status !== 'published' && !isAdmin) {
    throw ApiError.notFound('This opportunity could not be found.', 'OPPORTUNITY_NOT_FOUND');
  }
  return row;
}

async function getById(id, viewer) {
  return mapOpportunity(await findRow(id, viewer));
}

async function getSourceRow(connection, sourceId) {
  if (!sourceId) return null;
  const [rows] = await connection.query(
    'SELECT * FROM opportunity_sources WHERE id = ? LIMIT 1',
    [sourceId],
  );
  if (!rows.length) throw ApiError.unprocessable('The selected source portal does not exist.', 'INVALID_SOURCE', [
    { field: 'sourceId', message: 'Choose a source from the verified portals list.' },
  ]);
  return rows[0];
}

async function syncSkillsAndTags(connection, opportunityId, { requiredSkills, tags }) {
  if (requiredSkills !== undefined) {
    await connection.query('DELETE FROM opportunity_skills WHERE opportunity_id = ?', [opportunityId]);
    const skills = uniqueList(requiredSkills);
    if (skills.length) {
      await connection.query('INSERT INTO opportunity_skills (opportunity_id, skill) VALUES ?', [
        skills.map(skill => [opportunityId, skill]),
      ]);
    }
  }

  if (tags !== undefined) {
    await connection.query('DELETE FROM opportunity_tags WHERE opportunity_id = ?', [opportunityId]);
    const cleaned = uniqueList(tags);
    if (cleaned.length) {
      await connection.query('INSERT INTO opportunity_tags (opportunity_id, tag) VALUES ?', [
        cleaned.map(tag => [opportunityId, tag]),
      ]);
    }
  }
}

const jsonOrNull = value => (value === undefined ? undefined : value === null ? null : JSON.stringify(value));

async function syncEligibility(connection, opportunityId, eligibility) {
  if (!eligibility) return;
  const [rows] = await connection.query('SELECT * FROM eligibility_rules WHERE opportunity_id = ? LIMIT 1', [
    opportunityId,
  ]);
  const existing = rows[0] || {};
  const val = (key, column) => (eligibility[key] !== undefined ? eligibility[key] : existing[column] ?? null);
  const jsonVal = (key, column) => {
    if (eligibility[key] !== undefined) return jsonOrNull(eligibility[key]);
    return existing[column] ?? null;
  };

  const values = [
    opportunityId,
    val('minCgpa', 'min_cgpa'),
    val('minPercentage', 'min_percentage'),
    val('minAge', 'min_age'),
    val('maxAge', 'max_age'),
    eligibility.gender !== undefined ? eligibility.gender : existing.gender || 'Any',
    val('domicileDistrict', 'domicile_district'),
    val('domicileProvince', 'domicile_province'),
    jsonVal('eligibleProvinces', 'eligible_provinces'),
    jsonVal('requiredProgrammes', 'eligible_programmes'),
    val('semesterMin', 'semester_min'),
    val('semesterMax', 'semester_max'),
    (eligibility.requiresCnic !== undefined ? eligibility.requiresCnic : Boolean(existing.requires_cnic)) ? 1 : 0,
    (eligibility.requiresDomicile !== undefined ? eligibility.requiresDomicile : Boolean(existing.requires_domicile)) ? 1 : 0,
    existing.extra_requirements ?? null,
    eligibility.otherRequirements !== undefined ? jsonOrNull(eligibility.otherRequirements) : existing.other_requirements ?? null,
  ];

  await connection.query(
    `INSERT INTO eligibility_rules
       (opportunity_id, min_cgpa, min_percentage, min_age, max_age, gender, domicile_district, domicile_province,
        eligible_provinces, eligible_programmes, semester_min, semester_max, requires_cnic, requires_domicile,
        extra_requirements, other_requirements)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       min_cgpa = VALUES(min_cgpa), min_percentage = VALUES(min_percentage), min_age = VALUES(min_age),
       max_age = VALUES(max_age), gender = VALUES(gender), domicile_district = VALUES(domicile_district),
       domicile_province = VALUES(domicile_province), eligible_provinces = VALUES(eligible_provinces),
       eligible_programmes = VALUES(eligible_programmes), semester_min = VALUES(semester_min),
       semester_max = VALUES(semester_max), requires_cnic = VALUES(requires_cnic),
       requires_domicile = VALUES(requires_domicile), other_requirements = VALUES(other_requirements)`,
    values,
  );
}

async function syncDocuments(connection, opportunityId, documents) {
  if (documents === undefined) return;
  await connection.query('DELETE FROM opportunity_documents WHERE opportunity_id = ?', [opportunityId]);
  const seen = new Set();
  const rows = [];
  for (const document of documents) {
    const name = String(document.name || '').trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    rows.push([opportunityId, name, document.mandatory === false ? 0 : 1, document.notes || null]);
  }
  if (rows.length) {
    await connection.query(
      'INSERT INTO opportunity_documents (opportunity_id, document_name, is_mandatory, notes) VALUES ?',
      [rows],
    );
  }
}

async function logVerification(connection, { entityType, entityId, entityLabel, actorId, action, previousVerified, newVerified, details }) {
  await connection.query(
    `INSERT INTO verification_logs
       (entity_type, entity_id, entity_label, actor_id, action, previous_verified, new_verified, details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entityType,
      String(entityId),
      entityLabel || null,
      actorId || null,
      action,
      previousVerified === undefined ? null : (previousVerified ? 1 : 0),
      newVerified === undefined ? null : (newVerified ? 1 : 0),
      details ? JSON.stringify(details) : null,
    ],
  );
}

async function create(data, adminId) {
  const opportunityId = await withTransaction(async connection => {
    const source = await getSourceRow(connection, data.sourceId || null);
    const sourceUrl = data.sourceUrl || source?.url || null;
    const sourceVerified = data.sourceVerified ?? (source ? Boolean(source.verified) : false);
    const lastVerifiedAt = sourceVerified ? source?.last_verified_at || new Date() : null;

    const [result] = await connection.query(
      `INSERT INTO opportunities
         (title, organization, description, category, location, province, district, deadline, opens_at,
          education_level, min_experience_years, source_id, source_url, application_url, application_procedure,
          source_verified, last_verified_at, featured, status, posted_at, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.title,
        data.organization,
        data.description,
        data.category,
        data.location,
        data.province || null,
        data.district || null,
        data.deadline || null,
        data.opensAt || null,
        data.education || 'Any',
        data.minExperienceYears ?? 0,
        data.sourceId || null,
        sourceUrl,
        data.applicationUrl || null,
        data.applicationProcedure || null,
        sourceVerified ? 1 : 0,
        lastVerifiedAt,
        data.featured ? 1 : 0,
        data.status || 'draft',
        data.postedAt || today(),
        adminId,
      ],
    );

    const id = Number(result.insertId);
    await syncSkillsAndTags(connection, id, data);
    await syncEligibility(connection, id, data.eligibility);
    await syncDocuments(connection, id, data.documents);
    if (sourceVerified) {
      await logVerification(connection, {
        entityType: 'opportunity',
        entityId: id,
        entityLabel: data.title,
        actorId: adminId,
        action: 'verified',
        previousVerified: null,
        newVerified: true,
        details: { sourceId: data.sourceId || null, trigger: 'create' },
      });
    }
    return id;
  });

  return getById(opportunityId, { role: 'admin' });
}

async function update(id, data, adminId) {
  await withTransaction(async connection => {
    const [rows] = await connection.query('SELECT * FROM opportunities WHERE id = ? FOR UPDATE', [id]);
    const existing = rows[0];
    if (!existing) throw ApiError.notFound('This opportunity could not be found.', 'OPPORTUNITY_NOT_FOUND');

    const sourceChanged = data.sourceId !== undefined;
    const source = sourceChanged ? await getSourceRow(connection, data.sourceId || null) : null;

    const next = {
      title: data.title ?? existing.title,
      organization: data.organization ?? existing.organization,
      description: data.description ?? existing.description,
      category: data.category ?? existing.category,
      location: data.location ?? existing.location,
      province: data.province !== undefined ? data.province || null : existing.province,
      district: data.district !== undefined ? data.district || null : existing.district,
      deadline: data.deadline !== undefined ? data.deadline || null : existing.deadline,
      opens_at: data.opensAt !== undefined ? data.opensAt || null : existing.opens_at,
      education_level: data.education ?? existing.education_level,
      min_experience_years: data.minExperienceYears ?? existing.min_experience_years,
      source_id: sourceChanged ? data.sourceId || null : existing.source_id,
      source_url: data.sourceUrl !== undefined
        ? data.sourceUrl || null
        : sourceChanged
          ? source?.url || null
          : existing.source_url,
      application_url: data.applicationUrl !== undefined ? data.applicationUrl || null : existing.application_url,
      application_procedure: data.applicationProcedure !== undefined
        ? data.applicationProcedure || null
        : existing.application_procedure,
      source_verified: data.sourceVerified !== undefined
        ? (data.sourceVerified ? 1 : 0)
        : sourceChanged
          ? (source?.verified ? 1 : 0)
          : existing.source_verified,
      last_verified_at: sourceChanged || data.sourceVerified !== undefined
        ? ((data.sourceVerified ?? source?.verified) ? source?.last_verified_at || new Date() : null)
        : existing.last_verified_at,
      featured: data.featured !== undefined ? (data.featured ? 1 : 0) : existing.featured,
      status: data.status ?? existing.status,
      posted_at: data.postedAt ?? existing.posted_at,
    };

    await connection.query(
      `UPDATE opportunities SET
         title = ?, organization = ?, description = ?, category = ?, location = ?, province = ?, district = ?,
         deadline = ?, opens_at = ?, education_level = ?, min_experience_years = ?, source_id = ?, source_url = ?,
         application_url = ?, application_procedure = ?,
         source_verified = ?, last_verified_at = ?, featured = ?, status = ?, posted_at = ?
       WHERE id = ?`,
      [
        next.title, next.organization, next.description, next.category, next.location, next.province, next.district,
        next.deadline, next.opens_at, next.education_level, next.min_experience_years, next.source_id, next.source_url,
        next.application_url, next.application_procedure,
        next.source_verified, next.last_verified_at, next.featured, next.status, next.posted_at, id,
      ],
    );

    await syncSkillsAndTags(connection, id, data);
    await syncEligibility(connection, id, data.eligibility);
    await syncDocuments(connection, id, data.documents);

    const wasVerified = Boolean(Number(existing.source_verified));
    const isVerified = Boolean(Number(next.source_verified));
    if (wasVerified !== isVerified) {
      await logVerification(connection, {
        entityType: 'opportunity',
        entityId: id,
        entityLabel: next.title,
        actorId: adminId,
        action: isVerified ? 'verified' : 'unverified',
        previousVerified: wasVerified,
        newVerified: isVerified,
        details: { sourceId: next.source_id, trigger: 'update' },
      });
    }
  });

  return getById(id, { role: 'admin' });
}

async function remove(id) {
  const [result] = await pool.query('DELETE FROM opportunities WHERE id = ?', [id]);
  if (!result.affectedRows) throw ApiError.notFound('This opportunity could not be found.', 'OPPORTUNITY_NOT_FOUND');
}

async function setStatus(id, status) {
  const [result] = await pool.query('UPDATE opportunities SET status = ? WHERE id = ?', [status, id]);
  if (!result.affectedRows) throw ApiError.notFound('This opportunity could not be found.', 'OPPORTUNITY_NOT_FOUND');
  return getById(id, { role: 'admin' });
}

// Best-effort analytics write; a logging failure must never break a page view.
async function recordView(opportunityId, studentId, viewerType) {
  try {
    await pool.query(
      'INSERT INTO opportunity_views (opportunity_id, student_id, viewer_type) VALUES (?, ?, ?)',
      [opportunityId, studentId || null, viewerType || 'public'],
    );
  } catch (error) {
    console.error('[opportunities] view log failed:', error.code || error.message);
  }
}

const VERIFICATION_ACTIONS = {
  unverified: 'unverified',
  pending_review: 'pending_review',
  verified: 'verified',
  rejected: 'rejected',
  expired: 'expired',
};

async function setVerification(id, input, actorId) {
  await withTransaction(async connection => {
    const [rows] = await connection.query('SELECT * FROM opportunities WHERE id = ? FOR UPDATE', [id]);
    const existing = rows[0];
    if (!existing) throw ApiError.notFound('This opportunity could not be found.', 'OPPORTUNITY_NOT_FOUND');

    const nextSourceUrl = input.sourceUrl !== undefined ? input.sourceUrl || null : existing.source_url;
    const nextCheckedOn = input.sourceCheckedOn !== undefined ? input.sourceCheckedOn : existing.source_checked_on;

    if (input.status === 'verified') {
      const missing = [];
      if (!nextSourceUrl) missing.push({ field: 'sourceUrl', message: 'Record the original provider URL before verifying.' });
      if (!nextCheckedOn) missing.push({ field: 'sourceCheckedOn', message: 'Record the date you checked the original source.' });
      if (missing.length) {
        throw ApiError.unprocessable(
          'An opportunity cannot be verified without the original source URL and the date it was checked.',
          'VERIFICATION_REQUIRES_EVIDENCE',
          missing,
        );
      }
      if (String(nextCheckedOn).slice(0, 10) > today()) {
        throw ApiError.unprocessable(
          'The source check date cannot be in the future.',
          'VERIFICATION_DATE_IN_FUTURE',
          [{ field: 'sourceCheckedOn', message: 'Use today or an earlier date.' }],
        );
      }
    }

    const wasVerified = Boolean(Number(existing.source_verified));
    const isVerified = input.status === 'verified';

    await connection.query(
      `UPDATE opportunities SET
         verification_status = ?, source_url = ?, source_checked_on = ?,
         source_verified = ?, last_verified_at = ?
       WHERE id = ?`,
      [
        input.status,
        nextSourceUrl,
        nextCheckedOn,
        isVerified ? 1 : 0,
        isVerified ? new Date() : existing.last_verified_at,
        id,
      ],
    );

    await logVerification(connection, {
      entityType: 'opportunity',
      entityId: id,
      entityLabel: existing.title,
      actorId,
      action: VERIFICATION_ACTIONS[input.status],
      previousVerified: wasVerified,
      newVerified: isVerified,
      details: {
        status: input.status,
        previousStatus: existing.verification_status,
        sourceUrl: nextSourceUrl,
        sourceCheckedOn: nextCheckedOn,
        note: input.note || null,
      },
    });
  });

  return getById(id, { role: 'admin' });
}

async function listSources() {
  const [rows] = await pool.query('SELECT * FROM opportunity_sources ORDER BY verified DESC, name ASC');
  return rows.map(mapSource);
}

async function setSourceVerified(id, verified, actorId) {
  const source = await withTransaction(async connection => {
    const [rows] = await connection.query('SELECT * FROM opportunity_sources WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) throw ApiError.notFound('This source portal could not be found.', 'SOURCE_NOT_FOUND');
    const previousVerified = Boolean(Number(rows[0].verified));

    const verifiedAt = verified ? new Date() : null;
    await connection.query(
      'UPDATE opportunity_sources SET verified = ?, last_verified_at = ? WHERE id = ?',
      [verified ? 1 : 0, verifiedAt, id],
    );
    const [propagated] = await connection.query(
      'UPDATE opportunities SET source_verified = ?, last_verified_at = ? WHERE source_id = ?',
      [verified ? 1 : 0, verifiedAt, id],
    );

    if (previousVerified !== Boolean(verified)) {
      await logVerification(connection, {
        entityType: 'source',
        entityId: id,
        entityLabel: rows[0].name,
        actorId,
        action: verified ? 'verified' : 'unverified',
        previousVerified,
        newVerified: Boolean(verified),
        details: { opportunitiesUpdated: propagated.affectedRows },
      });
    }

    const [updated] = await connection.query('SELECT * FROM opportunity_sources WHERE id = ?', [id]);
    return updated[0];
  });

  return mapSource(source);
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  setStatus,
  setVerification,
  listSources,
  setSourceVerified,
  recordView,
};
