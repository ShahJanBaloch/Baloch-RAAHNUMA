// src/pages/admin/ProgressReview.jsx
import React, { useEffect, useState } from 'react';
import { FaClipboardCheck, FaExternalLinkAlt, FaInfoCircle, FaSyncAlt, FaTimes } from 'react-icons/fa';
import { adminService, PROGRESS_LABELS } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import { formatDate } from '../../utils/format';

const STATUS_ENTRIES = Object.entries(PROGRESS_LABELS);

const dateLabel = value => (value ? formatDate(value) : '—');

export default function ProgressReview() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [noteFor, setNoteFor] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setMessage('');
    adminService
      .getProgress({ ...(status ? { status } : {}), limit: 100 })
      .then(result => {
        if (!active) return;
        const nextItems = Array.isArray(result) ? result : result?.items || [];
        setItems(nextItems);
        setTotal(typeof result?.total === 'number' ? result.total : nextItems.length);
      })
      .catch(err => active && setError(err.message || 'Could not load reported progress.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [status, reloadKey]);

  const startNote = item => {
    setNoteFor(item.id);
    setNoteText(item.notes || '');
    setMessage('');
    setError('');
  };

  const cancelNote = () => {
    setNoteFor(null);
    setNoteText('');
  };

  const saveNote = async item => {
    if (!noteText.trim()) {
      setError('Write a short review note before saving.');
      return;
    }
    setSavingId(item.id);
    setError('');
    setMessage('');
    try {
      await adminService.reviewProgress(item.id, noteText.trim());
      setItems(current => current.map(row => (row.id === item.id ? { ...row, notes: noteText.trim() } : row)));
      setMessage(
        `Review note saved for ${item.studentName || 'student'}. The student-reported status was not changed.`,
      );
      setNoteFor(null);
      setNoteText('');
    } catch (err) {
      setError(err.message || 'Could not save the review note.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Tracking</p>
          <h1 className="mt-1 text-3xl font-bold text-primary">Progress review</h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Read-only view of the progress students report on official portals. Raah-E-Youth Portal does not submit
            applications, and admins are not the selection authority, so a review note never overwrites the
            student-reported status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey(key => key + 1)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
        >
          <FaSyncAlt aria-hidden="true" /> Refresh
        </button>
      </header>

      <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
        <FaInfoCircle className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>
          Statuses marked <span className="font-semibold">student-reported</span> come straight from the student&apos;s
          own tracking. Review notes are audit comments only — they do not change the status, and official evidence is
          required before any status correction.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-[240px_1fr] sm:items-end">
          <div>
            <label htmlFor="progress-status" className="block text-sm font-medium text-slate-700">
              Filter by status
            </label>
            <select
              id="progress-status"
              value={status}
              onChange={event => setStatus(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
            >
              <option value="">All statuses</option>
              {STATUS_ENTRIES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <p role="status" className="text-sm text-slate-500 sm:justify-self-end">
            {loading ? 'Loading reported progress…' : `${items.length} of ${total} record${total === 1 ? '' : 's'} shown`}
          </p>
        </div>
      </div>

      {message && (
        <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm font-medium text-teal-800">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2, 3].map(index => (
            <div key={index} className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : items.length ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[1040px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Opportunity</th>
                <th className="px-4 py-3 font-semibold">Reported status</th>
                <th className="px-4 py-3 font-semibold">Student-reported</th>
                <th className="px-4 py-3 font-semibold">External reference</th>
                <th className="px-4 py-3 font-semibold">Submitted</th>
                <th className="px-4 py-3 font-semibold">Redirects</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
                <th className="px-4 py-3 text-right font-semibold">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map(item => (
                <React.Fragment key={item.id}>
                  <tr className="align-top hover:bg-slate-50/70">
                    <td className="px-4 py-4">
                      <p className="font-semibold text-primary">{item.studentName || 'Unknown student'}</p>
                      <p className="text-xs text-slate-500">{item.studentEmail || '—'}</p>
                    </td>
                    <td className="max-w-xs px-4 py-4">
                      <div className="flex items-start gap-1">
                        <div className="min-w-0">
                          <p className="truncate text-slate-700">{item.opportunity?.title || 'Listing removed'}</p>
                          <p className="text-xs text-slate-500">{item.opportunity?.organization || '—'}</p>
                        </div>
                        {item.opportunity?.applicationUrl && (
                          <a
                            href={item.opportunity.applicationUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 text-secondary hover:underline"
                            aria-label={`Open official application link for ${item.opportunity.title}`}
                          >
                            <FaExternalLinkAlt aria-hidden="true" className="text-xs" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge>{PROGRESS_LABELS[item.status] || item.status}</StatusBadge>
                    </td>
                    <td className="px-4 py-4">
                      {item.isStudentReported ? (
                        <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200">
                          Student-reported
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-slate-500">System / confirmed</span>
                      )}
                    </td>
                    <td className="max-w-[12rem] px-4 py-4">
                      <p className="truncate text-xs text-slate-600">{item.externalReference || '—'}</p>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600">{dateLabel(item.submittedOn)}</td>
                    <td className="px-4 py-4 text-xs text-slate-600">
                      {Number(item.redirectCount || 0)}
                      {item.lastRedirectedAt && (
                        <span className="block text-slate-400">last {formatDate(item.lastRedirectedAt)}</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600">{dateLabel(item.updatedAt)}</td>
                    <td className="px-4 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => (noteFor === item.id ? cancelNote() : startNote(item))}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline"
                        aria-expanded={noteFor === item.id}
                      >
                        {noteFor === item.id ? (
                          <>
                            <FaTimes aria-hidden="true" /> Cancel
                          </>
                        ) : (
                          <>
                            <FaClipboardCheck aria-hidden="true" /> Add review note
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                  {noteFor === item.id && (
                    <tr className="bg-slate-50">
                      <td colSpan={9} className="px-4 py-4">
                        <div className="rounded-lg border border-slate-200 bg-white p-4">
                          <label
                            htmlFor={`review-note-${item.id}`}
                            className="block text-sm font-medium text-slate-700"
                          >
                            Review note for {item.studentName || 'this student'}
                          </label>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Saved to the audit history only. The student-reported status stays unchanged.
                          </p>
                          <textarea
                            id={`review-note-${item.id}`}
                            rows={3}
                            maxLength={500}
                            value={noteText}
                            onChange={event => setNoteText(event.target.value)}
                            placeholder="e.g. Verified the portal announcement on 12 Nov; student evidence matches."
                            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          />
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={savingId === item.id}
                              onClick={() => saveNote(item)}
                              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {savingId === item.id ? 'Saving…' : 'Save review note'}
                            </button>
                            <button
                              type="button"
                              onClick={cancelNote}
                              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          icon={<FaClipboardCheck />}
          title="No progress records match this filter"
          description="Students have not reported progress for this status yet. Try another status or refresh."
          action={
            status ? (
              <button
                type="button"
                onClick={() => setStatus('')}
                className="rounded-lg bg-primary px-4 py-2 font-semibold text-white"
              >
                Show all statuses
              </button>
            ) : null
          }
        />
      )}
    </section>
  );
}
