// src/services/progressService.js
// Student-reported external application progress. Raah-E-Youth Portal never submits
// an application; these statuses record what the student reports and are
// labelled accordingly. Opening the official portal is logged but never
// auto-marks an application as submitted.
const { pool, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { mapProgress } = require('../utils/mappers');
const opportunityService = require('./opportunityService');
const documentService = require('./documentService');

const STATUSES = [
  'NOT_STARTED',
  'PREPARING_DOCUMENTS',
  'READY_TO_APPLY',
  'APPLYING_ON_OFFICIAL_PORTAL',
  'APPLIED_EXTERNALLY',
  'UNDER_OFFICIAL_REVIEW',
  'SHORTLISTED',
  'SELECTED',
  'NOT_SELECTED',
  'WAITING_LIST',
  'WITHDRAWN',
];

const OPPORTUNITY_COLUMNS = `
  o.title, o.organization, o.category, o.deadline, o.application_url, o.source_url,
  o.verification_status, o.status AS opportunity_status
`;

async function assertOpportunity(connection, opportunityId) {
  const [rows] = await connection.query('SELECT id, status, title FROM opportunities WHERE id = ? LIMIT 1', [
    opportunityId,
  ]);
  if (!rows.length) throw ApiError.notFound('This opportunity could not be found.', 'OPPORTUNITY_NOT_FOUND');
  return rows[0];
}

async function recordHistory(connection, progressId, fromStatus, toStatus, note, actorType, actorId) {
  await connection.query(
    `INSERT INTO application_progress_history (progress_id, from_status, to_status, note, actor_type, actor_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [progressId, fromStatus || null, toStatus, note || null, actorType, actorId || null],
  );
}

async function ensureRow(connection, studentId, opportunityId) {
  await connection.query(
    'INSERT IGNORE INTO student_opportunity_progress (student_id, opportunity_id) VALUES (?, ?)',
    [studentId, opportunityId],
  );
  const [rows] = await connection.query(
    'SELECT * FROM student_opportunity_progress WHERE student_id = ? AND opportunity_id = ? FOR UPDATE',
    [studentId, opportunityId],
  );
  return rows[0];
}

function decorate(row, opportunity) {
  return {
    ...mapProgress(row),
    opportunity: opportunity
      ? {
          id: Number(opportunity.id ?? row.opportunity_id),
          title: opportunity.title,
          organization: opportunity.organization,
          category: opportunity.category,
          deadline: opportunity.deadline || null,
          applicationUrl: opportunity.application_url || '',
          sourceUrl: opportunity.source_url || '',
          verificationStatus: opportunity.verification_status || 'unverified',
          status: opportunity.opportunity_status || 'published',
        }
      : null,
  };
}

async function list(studentId) {
  const [rows] = await pool.query(
    `SELECT p.*, ${OPPORTUNITY_COLUMNS}
       FROM student_opportunity_progress p
       JOIN opportunities o ON o.id = p.opportunity_id
      WHERE p.student_id = ?
      ORDER BY p.updated_at DESC, p.id DESC`,
    [studentId],
  );
  return rows.map(row => decorate(row, row));
}

async function get(studentId, opportunityId) {
  const [rows] = await pool.query(
    `SELECT p.*, ${OPPORTUNITY_COLUMNS}
       FROM student_opportunity_progress p
       JOIN opportunities o ON o.id = p.opportunity_id
      WHERE p.student_id = ? AND p.opportunity_id = ?
      LIMIT 1`,
    [studentId, opportunityId],
  );
  if (!rows.length) return null;
  const progress = decorate(rows[0], rows[0]);
  const opportunity = await opportunityService.getById(opportunityId, { role: 'student' });
  progress.readiness = await documentService.readiness(studentId, opportunity);
  return progress;
}

// Called when a student starts preparing. Creates the tracker and keeps the
// existing row if it is already further along.
async function prepare(studentId, opportunityId) {
  const result = await withTransaction(async connection => {
    const opportunity = await assertOpportunity(connection, opportunityId);
    if (opportunity.status !== 'published') {
      throw ApiError.unprocessable('This opportunity is not published.', 'OPPORTUNITY_NOT_OPEN');
    }
    const row = await ensureRow(connection, studentId, opportunityId);
    if (row.status === 'NOT_STARTED') {
      await connection.query(
        "UPDATE student_opportunity_progress SET status = 'PREPARING_DOCUMENTS' WHERE id = ?",
        [row.id],
      );
      await recordHistory(connection, row.id, 'NOT_STARTED', 'PREPARING_DOCUMENTS', 'Student started preparing documents.', 'student', studentId);
      row.status = 'PREPARING_DOCUMENTS';
    }
    return row;
  });
  return get(studentId, opportunityId);
}

async function updateStatus(studentId, opportunityId, { status, note }) {
  if (!STATUSES.includes(status)) {
    throw ApiError.unprocessable('Unknown progress status.', 'INVALID_PROGRESS_STATUS', [
      { field: 'status', message: `Use one of: ${STATUSES.join(', ')}.` },
    ]);
  }
  await withTransaction(async connection => {
    await assertOpportunity(connection, opportunityId);
    const row = await ensureRow(connection, studentId, opportunityId);
    if (row.status === status) return;
    await connection.query(
      'UPDATE student_opportunity_progress SET status = ?, is_student_reported = 1 WHERE id = ?',
      [status, row.id],
    );
    await recordHistory(connection, row.id, row.status, status, note, 'student', studentId);
  });
  return get(studentId, opportunityId);
}

// Opening the official portal is logged for context only. It never changes the
// status, so a student is never shown as "applied" until they confirm it.
async function recordRedirect(studentId, opportunityId) {
  await withTransaction(async connection => {
    await assertOpportunity(connection, opportunityId);
    const row = await ensureRow(connection, studentId, opportunityId);
    await connection.query(
      `UPDATE student_opportunity_progress
          SET redirect_count = redirect_count + 1, last_redirected_at = NOW()
        WHERE id = ?`,
      [row.id],
    );
    await recordHistory(
      connection,
      row.id,
      row.status,
      row.status,
      'Opened the official application page for this opportunity.',
      'student',
      studentId,
    );
  });
  return get(studentId, opportunityId);
}

async function confirmSubmission(
  studentId,
  opportunityId,
  { externalReference, submittedOn, evidenceDocumentId, notes } = {},
) {
  if (evidenceDocumentId) {
    const [owned] = await pool.query('SELECT id FROM student_documents WHERE id = ? AND student_id = ? LIMIT 1', [
      evidenceDocumentId,
      studentId,
    ]);
    if (!owned.length) throw ApiError.notFound('Supporting document not found.', 'DOCUMENT_NOT_FOUND');
  }

  await withTransaction(async connection => {
    await assertOpportunity(connection, opportunityId);
    const row = await ensureRow(connection, studentId, opportunityId);
    await connection.query(
      `UPDATE student_opportunity_progress SET
         status = 'APPLIED_EXTERNALLY', is_student_reported = 1, external_reference = ?, submitted_on = ?,
         evidence_document_id = ?, notes = ?, confirmed_at = NOW()
       WHERE id = ?`,
      [
        externalReference || null,
        submittedOn || null,
        evidenceDocumentId || null,
        notes || null,
        row.id,
      ],
    );
    await recordHistory(
      connection,
      row.id,
      row.status,
      'APPLIED_EXTERNALLY',
      notes || 'Student confirmed they submitted the application on the official portal.',
      'student',
      studentId,
    );
  });
  return get(studentId, opportunityId);
}

async function history(studentId, opportunityId) {
  const [progress] = await pool.query(
    'SELECT id FROM student_opportunity_progress WHERE student_id = ? AND opportunity_id = ? LIMIT 1',
    [studentId, opportunityId],
  );
  if (!progress.length) return [];
  const [rows] = await pool.query(
    `SELECT h.*, u.name AS actor_name
       FROM application_progress_history h
       LEFT JOIN users u ON u.id = h.actor_id
      WHERE h.progress_id = ?
      ORDER BY h.created_at ASC, h.id ASC`,
    [progress[0].id],
  );
  return rows.map(row => ({
    id: Number(row.id),
    fromStatus: row.from_status,
    toStatus: row.to_status,
    note: row.note || '',
    actorType: row.actor_type,
    actorName: row.actor_name || (row.actor_type === 'system' ? 'Raah-E-Youth Portal' : null),
    createdAt: row.created_at,
  }));
}

/* ------------------------------------------------------------------ */
/* Admin (read-only tracking review)                                   */
/* ------------------------------------------------------------------ */

async function adminList({ status, opportunityId, limit = 100, page = 1 } = {}) {
  const where = ['1 = 1'];
  const params = [];
  if (status && STATUSES.includes(status)) {
    where.push('p.status = ?');
    params.push(status);
  }
  if (opportunityId) {
    where.push('p.opportunity_id = ?');
    params.push(opportunityId);
  }
  const size = Math.min(Math.max(Number(limit) || 100, 1), 200);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * size;

  const [[countRow]] = await pool.query(
    `SELECT COUNT(*) AS total FROM student_opportunity_progress p WHERE ${where.join(' AND ')}`,
    params,
  );
  const [rows] = await pool.query(
    `SELECT p.*, ${OPPORTUNITY_COLUMNS}, u.name AS student_name, u.email AS student_email
       FROM student_opportunity_progress p
       JOIN opportunities o ON o.id = p.opportunity_id
       JOIN users u ON u.id = p.student_id
      WHERE ${where.join(' AND ')}
      ORDER BY p.updated_at DESC, p.id DESC
      LIMIT ? OFFSET ?`,
    [...params, size, offset],
  );
  return {
    items: rows.map(row => ({
      ...decorate(row, row),
      studentName: row.student_name,
      studentEmail: row.student_email,
    })),
    total: Number(countRow.total),
    page: Math.max(Number(page) || 1, 1),
    limit: size,
  };
}

// Admins can add a review note but must not overwrite a student-reported status
// without official evidence.
async function adminReview(progressId, adminId, { note }) {
  if (!note || !String(note).trim()) {
    throw ApiError.unprocessable('A review note is required.', 'REVIEW_NOTE_REQUIRED');
  }
  await withTransaction(async connection => {
    const [rows] = await connection.query(
      'SELECT * FROM student_opportunity_progress WHERE id = ? FOR UPDATE',
      [progressId],
    );
    if (!rows.length) throw ApiError.notFound('Progress record not found.', 'PROGRESS_NOT_FOUND');
    await recordHistory(connection, rows[0].id, rows[0].status, rows[0].status, String(note).trim(), 'admin', adminId);
  });
  return { id: Number(progressId) };
}

module.exports = {
  STATUSES,
  list,
  get,
  prepare,
  updateStatus,
  recordRedirect,
  confirmSubmission,
  history,
  adminList,
  adminReview,
};
