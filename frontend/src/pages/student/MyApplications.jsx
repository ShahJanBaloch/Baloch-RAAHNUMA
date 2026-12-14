// src/pages/student/MyApplications.jsx
// Students record their own progress after applying on the official website.
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaClipboardCheck, FaExternalLinkAlt, FaUserEdit } from 'react-icons/fa';
import { progressService, PROGRESS_LABELS } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import ProgressBar from '../../components/ProgressBar';
import EmptyState from '../../components/EmptyState';
import { daysUntil, deadlineLabel, formatDate } from '../../utils/format';

const STATUS_OPTIONS = Object.entries(PROGRESS_LABELS);

export default function MyApplications() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const result = await progressService.list();
      setEntries(Array.isArray(result) ? result : []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener('raahnuma:applications', refresh);
    return () => window.removeEventListener('raahnuma:applications', refresh);
  }, [load]);

  const changeStatus = async (entry, status) => {
    if (status === entry.status) return;
    setBusyId(entry.opportunityId);
    setError('');
    setMessage('');
    try {
      const updated = await progressService.updateStatus(entry.opportunityId, { status });
      setEntries(current =>
        current.map(item =>
          item.opportunityId === entry.opportunityId ? { ...item, ...updated, opportunity: updated?.opportunity || item.opportunity } : item,
        ),
      );
      setMessage(`Progress updated to “${PROGRESS_LABELS[status]}” for ${entry.opportunity?.title || 'this opportunity'}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <p role="status" className="py-10 text-center text-slate-500">Loading your application progress…</p>;
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-primary">My Application Progress</h1>
        <p className="mt-2 max-w-3xl text-slate-600">
          Raah-E-Youth Portal helps you discover opportunities and prepare documents. Applications are submitted on the
          official website of each provider, so the statuses below are recorded by you as things move forward.
        </p>
      </header>

      {message && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={load} className="rounded-lg border border-rose-300 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100">
            Try again
          </button>
        </div>
      )}

      {entries.length === 0 ? (
        <EmptyState
          icon={<FaClipboardCheck />}
          title="No application progress tracked yet"
          description="Tracking starts when you begin preparing documents for an opportunity or record that you applied on an official website. Raah-E-Youth Portal never submits applications for you."
          action={
            <Link to="/student/explore" className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
              Explore opportunities
            </Link>
          }
        />
      ) : (
        <>
          <p className="text-sm text-slate-500">
            Tracking {entries.length} {entries.length === 1 ? 'opportunity' : 'opportunities'}.
          </p>

          <div className="space-y-4">
            {entries.map(entry => {
              const opportunity = entry.opportunity || {};
              const label = PROGRESS_LABELS[entry.status] || entry.status;
              const readiness = entry.readiness;
              const remaining = daysUntil(opportunity.deadline);
              const expired = remaining !== null && remaining < 0;
              const headingId = `progress-heading-${entry.opportunityId}`;
              return (
                <article
                  key={entry.id || entry.opportunityId}
                  aria-labelledby={headingId}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 id={headingId} className="text-lg font-semibold text-primary">
                          <Link to={`/student/opportunity/${entry.opportunityId}`} className="hover:text-secondary">
                            {opportunity.title || 'Opportunity'}
                          </Link>
                        </h2>
                        <StatusBadge tone={label}>{label}</StatusBadge>
                        {entry.isStudentReported && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                            <FaUserEdit aria-hidden="true" /> Student-reported
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-slate-500">
                        {opportunity.organization || 'Organization'}
                        {opportunity.category ? ` · ${opportunity.category}` : ''}
                      </p>
                    </div>
                    <div className="text-right text-sm">
                      <p className={expired ? 'font-semibold text-rose-600' : 'text-slate-600'}>
                        {deadlineLabel(opportunity.deadline)}
                      </p>
                      {entry.updatedAt && (
                        <p className="mt-0.5 text-xs text-slate-400">Updated {formatDate(entry.updatedAt)}</p>
                      )}
                    </div>
                  </div>

                  {entry.isStudentReported && (
                    <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                      You reported this step yourself. Raah-E-Youth Portal does not submit applications and does not receive
                      decisions from providers, so update this status whenever the provider contacts you.
                    </p>
                  )}

                  {readiness && typeof readiness.percentage === 'number' && (
                    <div className="mt-3 max-w-sm">
                      <ProgressBar
                        value={readiness.percentage}
                        label={
                          readiness.requiredCount
                            ? `Documents ready (${readiness.preparedRequired} of ${readiness.requiredCount} required)`
                            : 'Documents ready'
                        }
                        tone={readiness.ready ? 'bg-teal-600' : 'bg-secondary'}
                      />
                      {readiness.missingRequired?.length > 0 && (
                        <p className="mt-1 text-xs text-amber-700">
                          Still needed: {readiness.missingRequired.join(', ')}
                        </p>
                      )}
                    </div>
                  )}

                  {entry.externalReference && (
                    <p className="mt-3 text-sm text-slate-600">
                      Your reference: <span className="font-medium text-primary">{entry.externalReference}</span>
                      {entry.submittedOn ? ` · Submitted ${formatDate(entry.submittedOn)}` : ''}
                    </p>
                  )}

                  {entry.notes && (
                    <p className="mt-2 whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{entry.notes}</p>
                  )}

                  <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-4">
                    <div className="w-full max-w-xs">
                      <label htmlFor={`status-${entry.opportunityId}`} className="block text-sm font-medium text-slate-700">
                        Update your progress
                      </label>
                      <select
                        id={`status-${entry.opportunityId}`}
                        value={entry.status}
                        disabled={busyId === entry.opportunityId}
                        onChange={event => changeStatus(entry, event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm disabled:opacity-60"
                      >
                        {STATUS_OPTIONS.map(([value, optionLabel]) => (
                          <option key={value} value={value}>{optionLabel}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        to={`/student/prepare/${entry.opportunityId}`}
                        className="rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
                      >
                        Prepare application
                      </Link>
                      {opportunity.applicationUrl && (
                        <a
                          href={opportunity.applicationUrl}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
                        >
                          Official website <FaExternalLinkAlt aria-hidden="true" className="text-xs" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-sm">
            Raah-E-Youth Portal is a discovery and tracking tool. It does not submit applications, upload documents to
            providers, or receive official results. Always apply through the provider&apos;s official website.
          </p>
        </>
      )}
    </section>
  );
}
