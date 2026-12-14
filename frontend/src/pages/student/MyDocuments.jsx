// src/pages/student/MyDocuments.jsx
// Document Preparation Center: a private vault of reusable documents. Files are
// never shared with providers — students upload them here to prepare, then send
// them through the provider's official channel themselves.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaFolderOpen,
  FaUpload,
  FaDownload,
  FaTrashAlt,
  FaFileAlt,
  FaLock,
  FaSyncAlt,
} from 'react-icons/fa';
import { documentService } from '../../services/api';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import { formatDate } from '../../utils/format';
import {
  COMMON_DOCUMENT_TYPES,
  ACCEPT_ATTRIBUTE,
  MAX_DOCUMENT_BYTES,
  validateDocumentFile,
  formatFileSize,
} from '../../utils/documents';

const LIST_ID = 'common-document-types';

export default function MyDocuments() {
  const [documents, setDocuments] = useState([]);
  const [documentType, setDocumentType] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [rowBusy, setRowBusy] = useState(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const fileInputRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await documentService.list();
      setDocuments(list || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const existingTypes = new Set(documents.map(document => document.documentType.trim().toLowerCase()));

  const uploadDocument = async (type, selectedFile, { replace = false } = {}) => {
    const invalid = validateDocumentFile(selectedFile);
    if (invalid) {
      setActionError(invalid);
      setMessage('');
      return false;
    }
    const trimmed = String(type || '').trim();
    if (trimmed.length < 2) {
      setActionError('Enter a document type of at least 2 characters.');
      setMessage('');
      return false;
    }
    setActionError('');
    setMessage('');
    try {
      await documentService.upload({ documentType: trimmed, file: selectedFile });
      const list = await documentService.list();
      setDocuments(list || []);
      setMessage(
        replace || existingTypes.has(trimmed.toLowerCase())
          ? `“${trimmed}” replaced in your private document vault.`
          : `“${trimmed}” added to your private document vault.`,
      );
      return true;
    } catch (err) {
      setActionError(err.message);
      return false;
    }
  };

  const submit = async event => {
    event.preventDefault();
    setUploading(true);
    const saved = await uploadDocument(documentType, file);
    if (saved) {
      setDocumentType('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
    setUploading(false);
  };

  const replaceDocument = async (document, selectedFile) => {
    if (!selectedFile) return;
    setRowBusy(document.id);
    await uploadDocument(document.documentType, selectedFile, { replace: true });
    setRowBusy(null);
  };

  const download = async document => {
    setActionError('');
    try {
      await documentService.download(document);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const remove = async document => {
    if (!window.confirm(`Remove “${document.documentType}” from your document vault?`)) return;
    setRowBusy(document.id);
    setActionError('');
    try {
      await documentService.remove(document.id);
      setDocuments(current => current.filter(item => item.id !== document.id));
      setMessage(`“${document.documentType}” removed.`);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setRowBusy(null);
    }
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-primary">Document preparation center</h1>
          <p className="mt-2 text-slate-600">
            Upload each document once and reuse it across every opportunity you prepare.
          </p>
        </div>
        <Link
          to="/student/explore"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
        >
          Explore opportunities
        </Link>
      </header>

      <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
        <FaLock className="mt-0.5 shrink-0 text-secondary" aria-hidden="true" />
        <span>
          Your documents are private and only visible to you. Raah-E-Youth Portal stores them so you can prepare, but never
          sends them to providers. You submit documents yourself through the official application channel.
        </span>
      </p>

      <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-primary">Upload a document</h2>
        <p className="mt-1 text-sm text-slate-500">
          Accepted formats: PDF, JPG, PNG and WEBP · maximum {Math.round(MAX_DOCUMENT_BYTES / (1024 * 1024))} MB. Uploading
          the same document type again replaces the previous file.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Document type
            <input
              list={LIST_ID}
              value={documentType}
              onChange={event => setDocumentType(event.target.value)}
              maxLength={80}
              placeholder="e.g. CNIC Copy"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              required
            />
            <datalist id={LIST_ID}>
              {COMMON_DOCUMENT_TYPES.map(type => (
                <option key={type} value={type} />
              ))}
            </datalist>
          </label>

          <label className="block text-sm font-medium text-slate-700">
            File
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPT_ATTRIBUTE}
              onChange={event => setFile(event.target.files?.[0] || null)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-secondary"
              required
            />
          </label>
        </div>

        {file && (
          <p className="mt-2 text-xs text-slate-500">
            Selected: {file.name} · {formatFileSize(file.size)}
            {existingTypes.has(documentType.trim().toLowerCase()) && documentType.trim()
              ? ' · This will replace the existing file of the same type.'
              : ''}
          </p>
        )}

        <button
          type="submit"
          disabled={uploading}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FaUpload aria-hidden="true" /> {uploading ? 'Uploading…' : 'Upload document'}
        </button>
      </form>

      {message && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
      {actionError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{actionError}</p>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-primary">My documents</h2>
          <span className="text-sm text-slate-500">{documents.length} file(s)</span>
        </div>

        {loading ? (
          <p role="status" className="py-8 text-center text-slate-500">Loading your documents…</p>
        ) : documents.length ? (
          <ul className="mt-4 divide-y divide-slate-100">
            {documents.map(document => (
              <li key={document.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <FaFileAlt className="text-secondary" aria-hidden="true" />
                    <p className="font-semibold text-primary">{document.documentType}</p>
                    <StatusBadge>Uploaded</StatusBadge>
                  </div>
                  <p className="mt-0.5 truncate text-sm text-slate-600">{document.fileName}</p>
                  <p className="text-xs text-slate-500">
                    {formatFileSize(document.sizeBytes)} · Uploaded {formatDate(document.uploadedAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => download(document)}
                    disabled={rowBusy === document.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-secondary hover:text-secondary disabled:opacity-60"
                  >
                    <FaDownload aria-hidden="true" /> Download
                  </button>

                  <label
                    htmlFor={`replace-${document.id}`}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
                  >
                    <FaSyncAlt aria-hidden="true" /> {rowBusy === document.id ? 'Working…' : 'Replace'}
                  </label>
                  <input
                    id={`replace-${document.id}`}
                    type="file"
                    accept={ACCEPT_ATTRIBUTE}
                    className="sr-only"
                    disabled={rowBusy === document.id}
                    onChange={event => {
                      const selected = event.target.files?.[0];
                      if (selected) replaceDocument(document, selected);
                      event.target.value = '';
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => remove(document)}
                    disabled={rowBusy === document.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                  >
                    <FaTrashAlt aria-hidden="true" /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<FaFolderOpen />}
            title="Your document vault is empty"
            description="Upload your CNIC copy, transcript, resume or other documents to reuse them when preparing an application."
          />
        )}
      </section>

      <p className="text-xs text-slate-500">
        Tip: use consistent document type names (for example “CNIC Copy” or “Transcript”) so they automatically match the
        requirements published on each opportunity.
      </p>
    </section>
  );
}
