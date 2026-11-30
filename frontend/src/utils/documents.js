// src/utils/documents.js
// Client-side validation shared by the Document Preparation Center and the
// guided "Prepare My Application" flow. The server enforces the same limits.

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];
export const ACCEPT_ATTRIBUTE = '.pdf,.jpg,.jpeg,.png,.webp';

export const COMMON_DOCUMENT_TYPES = [
  'CNIC Copy',
  'Transcript',
  'Resume',
  'Domicile',
  'Photo',
  'Certificate',
  'Cover Letter',
  'Recommendation Letter',
  'Bank Statement',
  'Medical Certificate',
];

export function validateDocumentFile(file) {
  if (!file) return 'Choose a file to upload.';
  const name = String(file.name || '').toLowerCase();
  const allowed = ACCEPTED_EXTENSIONS.some(extension => name.endsWith(extension));
  if (!allowed) return 'Only PDF, JPG, PNG or WEBP files are accepted.';
  if (file.size > MAX_DOCUMENT_BYTES) return 'Files must be 5 MB or smaller.';
  if (!file.size) return 'The selected file is empty.';
  return '';
}

export function formatFileSize(bytes) {
  const value = Number(bytes || 0);
  if (!value) return '0 KB';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}
