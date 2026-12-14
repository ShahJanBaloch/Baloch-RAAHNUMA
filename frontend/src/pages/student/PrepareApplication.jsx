// src/pages/student/PrepareApplication.jsx
// Guided preparation flow. Raah-E-Youth Portal never submits the application: the
// final step redirects to the provider's official website and the student
// records what they submitted themselves.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  FaCheckCircle,
  FaTimesCircle,
  FaInfoCircle,
  FaFileUpload,
  FaDownload,
  FaTrashAlt,
  FaExternalLinkAlt,
  FaArrowRight,
  FaArrowLeft,
  FaClipboardCheck,
  FaUserEdit,
  FaFileAlt,
  FaHistory,
  FaShieldAlt,
} from 'react-icons/fa';
import {
  opportunityService,
  discoveryService,
  documentService,
  progressService,
  PROGRESS_LABELS,
} from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import ProgressBar from '../../components/ProgressBar';
import EligibilityCriteria from '../../components/EligibilityCriteria';
import ErrorAlert from '../../components/ErrorAlert';
import { deadlineLabel, formatDate } from '../../utils/format';
import {
  validateDocumentFile,
  formatFileSize,
  ACCEPT_ATTRIBUTE,
} from '../../utils/documents';

const STEPS = [
  { number: 1, title: 'Eligibility', hint: 'Check the published criteria' },
  { number: 2, title: 'Requirements', hint: 'Documents and conditions' },
  { number: 3, title: 'Documents', hint: 'Upload once, reuse anywhere' },
  { number: 4, title: 'Review', hint: 'Confirm everything is ready' },
  { number: 5, title: 'Apply externally', hint: 'Official website and tracking' },
];

const ELIGIBILITY_LABELS = {
  ELIGIBLE: 'Eligible',
  POTENTIALLY_ELIGIBLE: 'Potentially Eligible',
  NOT_ELIGIBLE: 'Not Eligible',
  NEEDS_MORE_INFORMATION: 'Eligibility Unknown',
};

const CONFIRM_LEAVING =
  'You are leaving Raah-E-Youth Portal and will apply on the official website. Raah-E-Youth Portal does not submit it on your behalf.';

const normalizeType = value => String(value || '').trim().toLowerCase();

export default function PrepareApplication() {
  const { id } = useParams();
  const [opportunity, setOpportunity] = useState(null);
  const [eligibility, setEligibility] = useState(null);
  const [eligibilityError, setEligibilityError] = useState('');
  const [documents, setDocuments] = useState([]);
  const [progress, setProgress] = useState(null);
  const [history, setHistory] = useState([]);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploadingType, setUploadingType] = useState('');
  const [confirmForm, setConfirmForm] = useState({
    externalReference: '',
    submittedOn: '',
    evidenceDocumentId: '',
    notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [item, studentDocuments, currentProgress] = await Promise.all([
        opportunityService.getById(id),
        documentService.list(),
        progressService.get(id).catch(() => null),
      ]);
      setOpportunity(item);
      setDocuments(studentDocuments || []);
      setProgress(currentProgress || null);
      if (currentProgress) {
        setConfirmForm({
          externalReference: currentProgress.externalReference || '',
          submittedOn: currentProgress.submittedOn ? String(currentProgress.submittedOn).slice(0, 10) : '',
          evidenceDocumentId: currentProgress.evidenceDocumentId ? String(currentProgress.evidenceDocumentId) : '',
          notes: currentProgress.notes || '',
        });
        progressService.history(id).then(rows => setHistory(rows || [])).catch(() => {});
      }
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
    discoveryService
      .checkEligibility(id)
      .then(result => setEligibility(result))
      .catch(err => setEligibilityError(err.message));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Progressive preparation: create the tracker on first visit. Errors are
  // ignored because preparation is optional — the student can still read the
  // requirements and documents.
  useEffect(() => {
    if (loading || error || progress || !opportunity) return undefined;
    let cancelled = false;
    progressService
      .prepare(id)
      .then(row => {
        if (cancelled) return;
        setProgress(row);
        progressService.history(id).then(rows => !cancelled && setHistory(rows || [])).catch(() => {});
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [loading, error, progress, opportunity, id]);

  const requirementDocuments = useMemo(() => {
    if (!opportunity) return [];
    if (opportunity.documents?.length > 0) return opportunity.documents;
    return [
      ...(opportunity.requiredDocuments || []).map(name => ({ name, mandatory: true })),
      ...(opportunity.optionalDocuments || []).map(name => ({ name, mandatory: false })),
    ];
  }, [opportunity]);

  const heldByType = useMemo(() => {
    const map = new Map();
    documents.forEach(document => map.set(normalizeType(document.documentType), document));
    return map;
  }, [documents]);

  const requiredDocuments = requirementDocuments.filter(document => document.mandatory);
  const preparedRequired = requiredDocuments.filter(document => heldByType.has(normalizeType(document.name))).length;
  const readinessPercent = requiredDocuments.length
    ? Math.round((preparedRequired / requiredDocuments.length) * 100)
    : 100;
  const readyToApply = preparedRequired === requiredDocuments.length;

  const refreshProgress = useCallback(async () => {
    const [row, rows] = await Promise.all([
      progressService.get(id).catch(() => null),
      progressService.history(id).catch(() => []),
    ]);
    setProgress(row || null);
    setHistory(rows || []);
  }, [id]);

  const refreshDocuments = async () => {
    const list = await documentService.list();
    setDocuments(list || []);
  };

  const clearFeedback = () => {
    setActionError('');
    setMessage('');
  };

  const uploadDocument = async (documentType, file) => {
    const invalid = validateDocumentFile(file);
    if (invalid) {
      setActionError(invalid);
      setMessage('');
      return;
    }
    clearFeedback();
    setUploadingType(documentType);
    try {
      await documentService.upload({ documentType, file });
      await refreshDocuments();
      setMessage(`“${documentType}” saved to your private document vault.`);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setUploadingType('');
    }
  };

  const onFileInput = (documentType, event) => {
    const file = event.target.files?.[0];
    if (file) uploadDocument(documentType, file);
    event.target.value = '';
  };

  const downloadDocument = async document => {
    clearFeedback();
    try {
      await documentService.download(document);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const removeDocument = async document => {
    if (!window.confirm(`Remove “${document.documentType}” from your document vault?`)) return;
    clearFeedback();
    try {
      await documentService.remove(document.id);
      await refreshDocuments();
      setMessage(`“${document.documentType}” removed.`);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const updateProgressStatus = async status => {
    clearFeedback();
    setBusy(true);
    try {
      const row = await progressService.updateStatus(id, { status });
      setProgress(row);
      await refreshProgress();
      setMessage(`Progress updated to “${PROGRESS_LABELS[status] || status}”.`);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleApply = event => {
    const confirmed = window.confirm(CONFIRM_LEAVING);
    if (!confirmed) {
      event.preventDefault();
      return;
    }
    // Opening the portal is logged for context, but never marks the student as
    // applied — only the confirmation form below does that.
    progressService
      .redirect(id)
      .then(() => refreshProgress())
      .catch(() => {});
  };

  const submitConfirmation = async event => {
    event.preventDefault();
    clearFeedback();
    setBusy(true);
    const payload = {};
    if (confirmForm.externalReference.trim()) payload.externalReference = confirmForm.externalReference.trim();
    if (confirmForm.submittedOn) payload.submittedOn = confirmForm.submittedOn;
    if (confirmForm.evidenceDocumentId) payload.evidenceDocumentId = Number(confirmForm.evidenceDocumentId);
    if (confirmForm.notes.trim()) payload.notes = confirmForm.notes.trim();
    try {
      const row = await progressService.confirm(id, payload);
      setProgress(row);
      await refreshProgress();
      setMessage('Recorded as applied on the official website (student-reported).');
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p role="status" className="py-10 text-center text-slate-500">Loading preparation flow…</p>;

  if (error) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <ErrorAlert message={error} title="Could not open this preparation flow" />
        <Link to="/student/explore" className="font-semibold text-secondary">← Back to explore</Link>
      </div>
    );
  }

  if (!opportunity) return null;

  const rule = opportunity.eligibility || {};
  const currentStatus = progress?.status;
  const statusLabel = PROGRESS_LABELS[currentStatus] || 'Not started';

  const stepBody = () => {
    if (step === 1) {
      return (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-primary">Step 1 · Eligibility</h2>
          {eligibility ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge>{ELIGIBILITY_LABELS[eligibility.status] || 'Eligibility Unknown'}</StatusBadge>
                {eligibility.checkedAt && (
                  <span className="text-xs text-slate-500">Checked {formatDate(eligibility.checkedAt)}</span>
                )}
              </div>
              {eligibility.summary && <p className="text-sm text-slate-700">{eligibility.summary}</p>}
              <EligibilityCriteria
                criteria={eligibility.criteria || []}
                missingInformation={eligibility.missingInformation || []}
                manualReview={eligibility.manualReview || []}
              />
              {eligibility.status === 'NEEDS_MORE_INFORMATION' && (
                <p className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
                  Some criteria could not be checked with your current profile.{' '}
                  <Link to="/student/profile" className="font-semibold underline">
                    Add the missing profile details
                  </Link>{' '}
                  and re-check before you apply.
                </p>
              )}
              {eligibility.disclaimer && <p className="text-xs text-slate-500">{eligibility.disclaimer}</p>}
            </>
          ) : eligibilityError ? (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              A detailed eligibility check is temporarily unavailable: {eligibilityError}. You can still review the
              published criteria below.
            </p>
          ) : (
            <p className="text-sm text-slate-500">Checking eligibility…</p>
          )}

          {rule.otherRequirements?.length > 0 && (
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-sm font-semibold text-primary">Also published by the provider</p>
              <ul className="mt-1 list-inside list-disc space-y-1 text-sm text-slate-700">
                {rule.otherRequirements.map(requirement => (
                  <li key={requirement.label}>
                    <span className="font-medium">{requirement.label}</span>
                    {requirement.description ? ` — ${requirement.description}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap gap-3 text-sm">
            <Link to="/student/profile" className="inline-flex items-center gap-1 font-semibold text-secondary hover:underline">
              <FaUserEdit aria-hidden="true" /> Update profile
            </Link>
            <Link to={`/student/eligibility/${id}`} className="font-semibold text-secondary hover:underline">
              Open the full eligibility checker →
            </Link>
          </div>
        </div>
      );
    }

    if (step === 2) {
      return (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-primary">Step 2 · Requirements</h2>
          {requirementDocuments.length ? (
            <ul className="space-y-2">
              {requirementDocuments.map(document => {
                const held = heldByType.has(normalizeType(document.name));
                return (
                  <li
                    key={document.name}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-sm"
                  >
                    <span className="inline-flex items-center gap-2 text-slate-700">
                      {held ? (
                        <FaCheckCircle className="text-teal-600" aria-hidden="true" />
                      ) : (
                        <FaFileAlt className="text-slate-400" aria-hidden="true" />
                      )}
                      {document.name}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${document.mandatory ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-200' : 'bg-slate-100 text-slate-600'}`}>
                        {document.mandatory ? 'Required' : 'Optional'}
                      </span>
                      <span className={`text-xs font-medium ${held ? 'text-teal-700' : 'text-slate-500'}`}>
                        {held ? 'In your vault' : 'Not uploaded'}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No specific documents were published for this listing.</p>
          )}

          <dl className="grid gap-3 rounded-lg border border-slate-200 p-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Education</dt>
              <dd className="text-slate-700">
                {!opportunity.education || opportunity.education === 'Any' ? 'Open to all levels' : opportunity.education}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Experience</dt>
              <dd className="text-slate-700">
                {opportunity.minExperienceYears > 0 ? `${opportunity.minExperienceYears}+ year(s)` : 'None required'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Deadline</dt>
              <dd className="text-slate-700">{deadlineLabel(opportunity.deadline)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Location</dt>
              <dd className="text-slate-700">{[opportunity.location, opportunity.province].filter(Boolean).join(' · ') || 'Not specified'}</dd>
            </div>
          </dl>

          {opportunity.requiredSkills?.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-primary">Skills mentioned</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {opportunity.requiredSkills.map(skill => (
                  <span key={skill} className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700">{skill}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (step === 3) {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-lg font-bold text-primary">Step 3 · Documents</h2>
            <Link to="/student/documents" className="text-sm font-semibold text-secondary hover:underline">
              Open document center →
            </Link>
          </div>

          <div className="rounded-lg border border-slate-200 p-3">
            <ProgressBar
              value={readinessPercent}
              label={`Required documents ready (${preparedRequired}/${requiredDocuments.length})`}
              tone={readinessPercent === 100 ? 'bg-teal-600' : 'bg-secondary'}
            />
            <p className="mt-1 text-xs text-slate-500">
              Documents are stored privately in your vault and can be reused for any opportunity.
            </p>
          </div>

          {requirementDocuments.length ? (
            <ul className="space-y-3">
              {requirementDocuments.map((document, index) => {
                const held = heldByType.get(normalizeType(document.name));
                const uploading = uploadingType === document.name;
                const inputId = `prepare-upload-${index}`;
                return (
                  <li key={document.name} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                        {held ? (
                          <FaCheckCircle className="text-teal-600" aria-hidden="true" />
                        ) : (
                          <FaTimesCircle className="text-rose-500" aria-hidden="true" />
                        )}
                        {document.name}
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${document.mandatory ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-slate-600'}`}>
                          {document.mandatory ? 'Required' : 'Optional'}
                        </span>
                      </div>
                      {held && (
                        <span className="text-xs text-slate-500">
                          {held.fileName} · {formatFileSize(held.sizeBytes)}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {held ? (
                        <>
                          <button
                            type="button"
                            onClick={() => downloadDocument(held)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
                          >
                            <FaDownload aria-hidden="true" /> Download
                          </button>
                          <button
                            type="button"
                            onClick={() => removeDocument(held)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            <FaTrashAlt aria-hidden="true" /> Remove
                          </button>
                        </>
                      ) : null}

                      <label
                        htmlFor={inputId}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary"
                      >
                        <FaFileUpload aria-hidden="true" />
                        {uploading ? 'Uploading…' : held ? 'Replace file' : 'Upload file'}
                      </label>
                      <input
                        id={inputId}
                        type="file"
                        accept={ACCEPT_ATTRIBUTE}
                        disabled={uploading}
                        onChange={event => onFileInput(document.name, event)}
                        className="sr-only"
                      />
                      <span className="text-xs text-slate-400">PDF, JPG, PNG or WEBP · max 5 MB</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              This listing does not publish specific documents. You can still prepare general documents from the{' '}
              <Link to="/student/documents" className="font-semibold text-secondary hover:underline">document center</Link>.
            </p>
          )}
        </div>
      );
    }

    if (step === 4) {
      const failedCriteria = eligibility?.criteria?.filter(criterion => criterion.status === 'FAILED') || [];
      const missingCriteria = eligibility?.criteria?.filter(criterion => criterion.status === 'MISSING_INFORMATION') || [];
      const missingDocuments = requiredDocuments.filter(document => !heldByType.has(normalizeType(document.name)));
      return (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-primary">Step 4 · Review checklist</h2>

          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-sm font-semibold text-primary">Required documents</p>
            {requiredDocuments.length ? (
              <ul className="mt-2 space-y-1 text-sm">
                {requiredDocuments.map(document => {
                  const held = heldByType.has(normalizeType(document.name));
                  return (
                    <li key={document.name} className={`flex items-center gap-2 ${held ? 'text-teal-700' : 'text-rose-700'}`}>
                      {held ? <FaCheckCircle aria-hidden="true" /> : <FaTimesCircle aria-hidden="true" />}
                      {document.name}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-slate-500">No mandatory documents were published.</p>
            )}
            {missingDocuments.length > 0 && (
              <p className="mt-2 text-xs text-rose-700">
                Upload the missing documents in step 3 before applying on the official website.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-sm font-semibold text-primary">Eligibility check</p>
            <p className="mt-1 text-sm text-slate-600">
              Status: <span className="font-semibold">{ELIGIBILITY_LABELS[eligibility?.status] || 'Not checked'}</span>
            </p>
            {failedCriteria.length > 0 && (
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-rose-700">
                {failedCriteria.map((criterion, index) => (
                  <li key={`${criterion.rule}-${index}`}>{criterion.reason || criterion.rule}</li>
                ))}
              </ul>
            )}
            {missingCriteria.length > 0 && (
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-sky-700">
                {missingCriteria.map((criterion, index) => (
                  <li key={`${criterion.rule}-${index}`}>{criterion.reason || `Missing ${criterion.missingField || 'information'}`}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => updateProgressStatus('READY_TO_APPLY')}
              disabled={busy || currentStatus === 'READY_TO_APPLY'}
              className="inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FaClipboardCheck aria-hidden="true" />
              {currentStatus === 'READY_TO_APPLY' ? 'Marked ready to apply' : 'Mark ready to apply'}
            </button>
            {!readyToApply && (
              <span className="text-xs text-amber-700">
                You can still continue — the provider may accept documents in another form.
              </span>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <h2 className="text-lg font-bold text-primary">Step 5 · Apply on the official website</h2>

        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-semibold">
            <FaInfoCircle aria-hidden="true" /> Raah-E-Youth Portal does not submit applications on your behalf
          </p>
          <p className="mt-1">
            You are leaving Raah-E-Youth Portal and will apply on the official website. Raah-E-Youth Portal does not submit it on
            your behalf. Return here afterwards to record what you submitted.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 p-3">
          <p className="text-sm font-semibold text-primary">Official application page</p>
          {opportunity.applicationUrl ? (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <a
                href={opportunity.applicationUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                onClick={handleApply}
                className="inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary"
              >
                Apply on Official Website <FaExternalLinkAlt size={11} aria-hidden="true" />
              </a>
              <span className="break-all text-xs text-slate-500">{opportunity.applicationUrl}</span>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              The official application link for this opportunity is not published. Follow the application procedure
              below or contact the provider through the official source.
            </p>
          )}
          {opportunity.applicationProcedure && (
            <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{opportunity.applicationProcedure}</p>
          )}
          {opportunity.sourceUrl && (
            <a
              href={opportunity.sourceUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-secondary hover:underline"
            >
              Official source <FaExternalLinkAlt size={10} aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 p-3">
          <p className="text-sm font-semibold text-primary">Keep your tracker up to date</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => updateProgressStatus('APPLYING_ON_OFFICIAL_PORTAL')}
              disabled={busy || currentStatus === 'APPLYING_ON_OFFICIAL_PORTAL'}
              className="rounded-lg border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
            >
              I am applying on the official portal
            </button>
            <button
              type="button"
              onClick={() => updateProgressStatus('UNDER_OFFICIAL_REVIEW')}
              disabled={busy || currentStatus === 'UNDER_OFFICIAL_REVIEW'}
              className="rounded-lg border border-amber-200 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60"
            >
              Application under official review
            </button>
          </div>
        </div>

        <form onSubmit={submitConfirmation} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <h3 className="text-sm font-bold text-primary">I have applied on the official website</h3>
          <p className="mt-1 text-xs text-slate-500">
            Optional details help you remember what you submitted. This is recorded as student-reported.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Reference number
              <input
                value={confirmForm.externalReference}
                onChange={event => setConfirmForm(current => ({ ...current, externalReference: event.target.value }))}
                maxLength={120}
                placeholder="Portal reference or tracking number"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Date submitted
              <input
                type="date"
                value={confirmForm.submittedOn}
                onChange={event => setConfirmForm(current => ({ ...current, submittedOn: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Supporting evidence (optional)
              <select
                value={confirmForm.evidenceDocumentId}
                onChange={event => setConfirmForm(current => ({ ...current, evidenceDocumentId: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
              >
                <option value="">No document selected</option>
                {documents.map(document => (
                  <option key={document.id} value={document.id}>
                    {document.documentType} · {document.fileName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
              Notes
              <textarea
                value={confirmForm.notes}
                onChange={event => setConfirmForm(current => ({ ...current, notes: event.target.value }))}
                rows={2}
                maxLength={2000}
                placeholder="Anything you want to remember about this submission"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-60"
          >
            <FaClipboardCheck aria-hidden="true" /> Record my application
          </button>
        </form>

        <div className="rounded-lg border border-slate-200 p-3 text-xs text-slate-600">
          <p className="flex items-center gap-2 font-semibold text-slate-700">
            <FaShieldAlt aria-hidden="true" /> Current tracker status: {statusLabel}
          </p>
          <p className="mt-1">
            Opening the official page is logged for your reference only. Raah-E-Youth Portal never marks you as applied until
            you record it above.
          </p>
        </div>
      </div>
    );
  };

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <Link to={`/student/opportunity/${id}`} className="text-sm font-semibold text-secondary hover:underline">
        ← Opportunity details
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-primary">Prepare my application</h1>
          <p className="mt-1 font-medium text-slate-700">{opportunity.title}</p>
          <p className="text-sm text-slate-500">
            {opportunity.organization} · {deadlineLabel(opportunity.deadline)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <StatusBadge>{statusLabel}</StatusBadge>
          <div className="w-44">
            <ProgressBar value={readinessPercent} label="Documents ready" />
          </div>
        </div>
      </header>

      {message && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
      {actionError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{actionError}</p>}

      <nav aria-label="Preparation steps" className="grid gap-2 sm:grid-cols-5">
        {STEPS.map(item => {
          const active = step === item.number;
          return (
            <button
              key={item.number}
              type="button"
              onClick={() => setStep(item.number)}
              aria-current={active ? 'step' : undefined}
              className={`rounded-lg border p-2 text-left transition ${
                active
                  ? 'border-secondary bg-teal-50 text-secondary'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-teal-200'
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-wide">Step {item.number}</span>
              <span className="block text-sm font-semibold">{item.title}</span>
              <span className="mt-0.5 block text-[11px] text-slate-500">{item.hint}</span>
            </button>
          );
        })}
      </nav>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        {stepBody()}

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setStep(current => Math.max(1, current - 1))}
            disabled={step === 1}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FaArrowLeft aria-hidden="true" /> Back
          </button>
          <button
            type="button"
            onClick={() => setStep(current => Math.min(STEPS.length, current + 1))}
            disabled={step === STEPS.length}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next step <FaArrowRight aria-hidden="true" />
          </button>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-xl font-bold text-primary">
          <FaHistory className="text-secondary" aria-hidden="true" /> Progress history
        </h2>
        {history.length ? (
          <ol className="mt-3 space-y-3">
            {history.map(entry => (
              <li key={entry.id} className="border-l-2 border-teal-200 pl-3">
                <p className="text-sm font-semibold text-slate-800">
                  {entry.fromStatus ? `${PROGRESS_LABELS[entry.fromStatus] || entry.fromStatus} → ` : ''}
                  {PROGRESS_LABELS[entry.toStatus] || entry.toStatus}
                </p>
                {entry.note && <p className="text-sm text-slate-600">{entry.note}</p>}
                <p className="mt-0.5 text-xs text-slate-400">
                  {formatDate(entry.createdAt)}
                  {entry.actorType ? ` · ${entry.actorType === 'student' ? 'You' : entry.actorName || entry.actorType}` : ''}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-sm text-slate-500">
            No progress recorded yet. Updates you make here will appear in this timeline.
          </p>
        )}
      </section>

      <p className="text-xs text-slate-500">
        Raah-E-Youth Portal is a discovery and tracking platform. It does not submit applications or communicate with providers
        on your behalf.
      </p>
    </section>
  );
}
