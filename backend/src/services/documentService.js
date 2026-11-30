// src/services/documentService.js
// Private student document vault. One file per document type, reusable across
// opportunities. Files live outside the web root and are only streamed after
// the calling student's ownership is checked.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { pool, withTransaction } = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { mapStudentDocument } = require('../utils/mappers');

const STORAGE_ROOT = env.DOCUMENT_STORAGE_DIR
  ? path.resolve(env.DOCUMENT_STORAGE_DIR)
  : path.resolve(__dirname, '../../storage/documents');

const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const EXTENSIONS = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function ensureRoot() {
  fs.mkdirSync(STORAGE_ROOT, { recursive: true });
}

const normalizeType = value => String(value || '').trim();

function absolutePath(storageKey) {
  // Defend against path traversal even though storage keys are generated here.
  const resolved = path.resolve(STORAGE_ROOT, storageKey);
  if (!resolved.startsWith(STORAGE_ROOT + path.sep)) {
    throw ApiError.forbidden('Invalid document reference.', 'INVALID_STORAGE_KEY');
  }
  return resolved;
}

async function list(studentId) {
  const [rows] = await pool.query(
    'SELECT * FROM student_documents WHERE student_id = ? ORDER BY document_type ASC',
    [studentId],
  );
  return rows.map(mapStudentDocument);
}

async function removeFileQuietly(storageKey) {
  if (!storageKey) return;
  try {
    await fs.promises.unlink(absolutePath(storageKey));
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('[documents] could not remove file:', error.code || error.message);
  }
}

async function save(studentId, { documentType, originalName, mimeType, buffer }) {
  const type = normalizeType(documentType);
  if (!type) throw ApiError.unprocessable('A document type is required.', 'DOCUMENT_TYPE_REQUIRED');
  if (type.length > 80) throw ApiError.unprocessable('Document type is too long.', 'DOCUMENT_TYPE_TOO_LONG');
  if (!buffer || !buffer.length) throw ApiError.unprocessable('The uploaded file is empty.', 'DOCUMENT_EMPTY');
  if (!ALLOWED_MIME.has(mimeType)) {
    throw ApiError.unprocessable('Only PDF, JPG, PNG or WEBP files are accepted.', 'DOCUMENT_TYPE_NOT_ALLOWED');
  }
  if (buffer.length > env.DOCUMENT_MAX_BYTES) {
    throw ApiError.unprocessable(
      `Files must be ${Math.floor(env.DOCUMENT_MAX_BYTES / 1024)} KB or smaller.`,
      'DOCUMENT_TOO_LARGE',
    );
  }

  ensureRoot();
  const extension = EXTENSIONS[mimeType] || path.extname(originalName || '') || '';
  const storageKey = `${studentId}/${crypto.randomUUID()}${extension}`;
  const target = absolutePath(storageKey);
  await fs.promises.mkdir(path.dirname(target), { recursive: true });
  await fs.promises.writeFile(target, buffer);

  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
  const safeName = String(originalName || `document${extension}`).slice(0, 255);

  try {
    const previous = await withTransaction(async connection => {
      const [rows] = await connection.query(
        'SELECT storage_key FROM student_documents WHERE student_id = ? AND document_type = ? LIMIT 1',
        [studentId, type],
      );
      await connection.query(
        `INSERT INTO student_documents
           (student_id, document_type, file_name, storage_key, mime_type, size_bytes, checksum)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           file_name = VALUES(file_name), storage_key = VALUES(storage_key), mime_type = VALUES(mime_type),
           size_bytes = VALUES(size_bytes), checksum = VALUES(checksum)`,
        [studentId, type, safeName, storageKey, mimeType, buffer.length, checksum],
      );
      return rows[0]?.storage_key || null;
    });
    if (previous) await removeFileQuietly(previous);
  } catch (error) {
    await removeFileQuietly(storageKey);
    throw error;
  }

  const [rows] = await pool.query(
    'SELECT * FROM student_documents WHERE student_id = ? AND document_type = ? LIMIT 1',
    [studentId, type],
  );
  return mapStudentDocument(rows[0]);
}

async function getOwnedRow(studentId, documentId) {
  const [rows] = await pool.query('SELECT * FROM student_documents WHERE id = ? AND student_id = ? LIMIT 1', [
    documentId,
    studentId,
  ]);
  if (!rows.length) throw ApiError.notFound('Document not found.', 'DOCUMENT_NOT_FOUND');
  return rows[0];
}

async function getFile(studentId, documentId) {
  const row = await getOwnedRow(studentId, documentId);
  const filePath = absolutePath(row.storage_key);
  if (!fs.existsSync(filePath)) throw ApiError.notFound('The stored file is missing.', 'DOCUMENT_FILE_MISSING');
  return {
    path: filePath,
    fileName: row.file_name,
    mimeType: row.mime_type,
    size: Number(row.size_bytes),
  };
}

async function remove(studentId, documentId) {
  const row = await getOwnedRow(studentId, documentId);
  await pool.query('DELETE FROM student_documents WHERE id = ? AND student_id = ?', [documentId, studentId]);
  await removeFileQuietly(row.storage_key);
}

const sameType = (a, b) => normalizeType(a).toLowerCase() === normalizeType(b).toLowerCase();

// Readiness for one opportunity: how many published required documents the
// student already holds. Optional documents are reported but never counted
// against the percentage.
async function readiness(studentId, opportunity) {
  const documents = opportunity?.documents || [];
  const required = documents.filter(document => document.mandatory);
  const optional = documents.filter(document => !document.mandatory);
  const held = await list(studentId);
  const heldTypes = held.map(document => document.documentType);

  const missingRequired = required.filter(item => !heldTypes.some(type => sameType(type, item.name))).map(item => item.name);
  const preparedRequired = required.length - missingRequired.length;
  const preparedOptional = optional.filter(item => heldTypes.some(type => sameType(type, item.name))).map(item => item.name);
  const percentage = required.length ? Math.round((preparedRequired / required.length) * 100) : 100;

  return {
    opportunityId: opportunity?.id ?? null,
    requiredCount: required.length,
    preparedRequired,
    optionalCount: optional.length,
    preparedOptional,
    missingRequired,
    ready: missingRequired.length === 0,
    percentage,
    totalDocuments: held.length,
  };
}

module.exports = {
  STORAGE_ROOT,
  ALLOWED_MIME,
  list,
  save,
  getFile,
  remove,
  readiness,
};
