// src/pages/student/OpportunityDetail.jsx
// Full opportunity detail for students. Raah-E-Youth Portal never submits
// applications: students prepare documents here and apply on the provider's
// official website, then record their own progress.
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  FaBookmark,
  FaRegBookmark,
  FaExternalLinkAlt,
  FaCheckCircle,
  FaClock,
  FaGraduationCap,
  FaMapMarkerAlt,
  FaBuilding,
  FaFileAlt,
  FaInfoCircle,
  FaClipboardCheck,
  FaShieldAlt,
  FaTimesCircle,
} from 'react-icons/fa';
import {
  opportunityService,
  studentService,
  progressService,
  discoveryService,
  PROGRESS_LABELS,
} from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import EligibilityCriteria from '../../components/EligibilityCriteria';
import ErrorAlert from '../../components/ErrorAlert';
import { deadlineLabel, formatDate, daysUntil } from '../../utils/format';

const ELIGIBILITY_LABELS = {
  ELIGIBLE: 'Eligible',
  POTENTIALLY_ELIGIBLE: 'Potentially Eligible',
  NOT_ELIGIBLE: 'Not Eligible',
  NEEDS_MORE_INFORMATION: 'Eligibility Unknown',
};

const VERIFICATION_LABELS = {
  verified: 'Verified',
  unverified: 'Unverified',
  pending_review: 'Pending review',
  rejected: 'Rejected',
  expired: 'Expired',
};

const CONFIRM_LEAVING =
  'You are leaving Raah-E-Youth Portal and will apply on the official website. Raah-E-Youth Portal does not submit it on your behalf.';

function MetaItem({ icon, label, value }) {
  return (
    <div className="flex items-start gap-2 text-sm text-slate-600">
      <span className="mt-0.5 text-secondary" aria-hidden="true">{icon}</span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="text-slate-700">{value}</p>
      </div>
    </div>
  );
}

export default function StudentOpportunity() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [eligibility, setEligibility] = useState(null);
  const [eligibilityError, setEligibilityError] = useState('');
  const [progress, setProgress] = useState(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [opportunity, savedIds, currentProgress] = await Promise.all([
        opportunityService.getById(id),
        studentService.getSaved(),
        progressService.get(id).catch(() => null),
      ]);
      setItem(opportunity);
      setSaved(savedIds.map(Number).includes(Number(id)));
      setProgress(currentProgress || null);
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

  const toggleSaved = async () => {
    setActionError('');
    try {
      const ids = await studentService.toggleSaved(id);
      setSaved(ids.map(Number).includes(Number(id)));
      setMessage(ids.map(Number).includes(Number(id)) ? 'Saved to your list.' : 'Removed from your saved list.');
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleApply = event => {
    const confirmed = window.confirm(CONFIRM_LEAVING);
    if (!confirmed) {
      event.preventDefault();
      return;
    }
    progressService
      .redirect(id)
      .then(row => setProgress(row))
      .catch(() => {});
  };

  if (loading) return <p role="status" className="py-10 text-center text-slate-500">Loading opportunity…</p>;

  if (error) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <ErrorAlert message={error} title="Opportunity unavailable" />
        <Link to="/student/explore" className="font-semibold text-secondary">← Back to explore</Link>
      </div>
    );
  }

  if (!item) return null;

  const documents =
    item.documents?.length > 0
      ? item.documents
      : [
          ...(item.requiredDocuments || []).map(name => ({ name, mandatory: true })),
          ...(item.optionalDocuments || []).map(name => ({ name, mandatory: false })),
        ];
  const criteria = eligibility?.criteria || item.eligibilityLabel?.criteria || [];
  const missingInformation = eligibility?.missingInformation || [];
  const manualReview = eligibility?.manualReview || [];
  const eligibilityStatus = eligibility?.status;
  const days = daysUntil(item.deadline);
  const expired = item.isExpired || (days !== null && days < 0);
  const verificationLabel = VERIFICATION_LABELS[item.verificationStatus] || 'Unverified';
  const rule = item.eligibility || {};

  return (
    <article className="mx-auto max-w-4xl space-y-6">
      <Link to="/student/explore" className="text-sm font-semibold text-secondary hover:underline">
        ← Explore opportunities
      </Link>

      <header>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={item.category}>{item.category}</StatusBadge>
          <StatusBadge>{verificationLabel}</StatusBadge>
          {item.eligibilityLabel?.label && <StatusBadge>{item.eligibilityLabel.label}</StatusBadge>}
          {expired && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
              <FaTimesCircle aria-hidden="true" /> Deadline passed
            </span>
          )}
        </div>
        <h1 className="mt-3 text-3xl font-bold leading-tight text-primary">{item.title}</h1>
        <p className="mt-2 inline-flex items-center gap-2 text-lg font-medium text-slate-600">
          <FaBuilding className="text-secondary" aria-hidden="true" /> {item.organization}
        </p>
      </header>

      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        <MetaItem
          icon={<FaMapMarkerAlt />}
          label="Location"
          value={[item.location, item.district, item.province].filter(Boolean).join(' · ') || 'Not specified'}
        />
        <MetaItem icon={<FaBuilding />} label="Category" value={item.category || 'Not specified'} />
        <MetaItem
          icon={<FaGraduationCap />}
          label="Education"
          value={!item.education || item.education === 'Any' ? 'Open to all levels' : item.education}
        />
        <MetaItem
          icon={<FaCheckCircle />}
          label="Experience"
          value={item.minExperienceYears > 0 ? `${item.minExperienceYears}+ year(s)` : 'No experience required'}
        />
        <MetaItem
          icon={<FaClock />}
          label="Deadline"
          value={item.deadline ? `${deadlineLabel(item.deadline)} (${formatDate(item.deadline)})` : 'Rolling intake'}
        />
        <MetaItem icon={<FaFileAlt />} label="Posted" value={item.postedAt ? formatDate(item.postedAt) : 'Not published'} />
      </div>

      {expired && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          This opportunity has passed its published deadline. Confirm on the official website whether a new intake is open
          before preparing documents.
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-primary">About this opportunity</h2>
        <p className="mt-3 whitespace-pre-line text-slate-700">{item.description}</p>
        {item.requiredSkills?.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-semibold text-primary">Skills mentioned</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {item.requiredSkills.map(skill => (
                <span key={skill} className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700">{skill}</span>
              ))}
            </div>
          </div>
        )}
        {item.tags?.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {item.tags.map(tag => (
              <span key={tag} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-primary">Your eligibility</h2>
          {eligibilityStatus && <StatusBadge>{ELIGIBILITY_LABELS[eligibilityStatus] || 'Eligibility Unknown'}</StatusBadge>}
        </div>

        {item.eligibilityLabel?.explanation && (
          <p className="mt-2 text-sm text-slate-600">{item.eligibilityLabel.explanation}</p>
        )}
        {eligibility?.summary && <p className="mt-2 text-sm text-slate-700">{eligibility.summary}</p>}

        <EligibilityCriteria
          criteria={criteria}
          missingInformation={missingInformation}
          manualReview={manualReview}
          className="mt-4"
        />

        {eligibilityError && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            A detailed eligibility check is temporarily unavailable: {eligibilityError}
          </p>
        )}

        {eligibilityStatus === 'NEEDS_MORE_INFORMATION' && (
          <p className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
            Add the missing profile details to get a definitive answer.{' '}
            <Link to="/student/profile" className="font-semibold underline">Update profile</Link>
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <Link to={`/student/eligibility/${item.id}`} className="font-semibold text-secondary hover:underline">
            Open the full eligibility checker →
          </Link>
          {eligibility?.checkedAt && (
            <span className="text-xs text-slate-500">Checked {formatDate(eligibility.checkedAt)}</span>
          )}
        </div>
        {eligibility?.disclaimer && <p className="mt-2 text-xs text-slate-500">{eligibility.disclaimer}</p>}
      </section>

      {item.eligibility && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold text-primary">Published eligibility criteria</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            {rule.minCgpa !== null && rule.minCgpa !== undefined && (
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Minimum CGPA</dt><dd className="text-slate-700">{rule.minCgpa}</dd></div>
            )}
            {rule.minPercentage !== null && rule.minPercentage !== undefined && (
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Minimum percentage</dt><dd className="text-slate-700">{rule.minPercentage}%</dd></div>
            )}
            {(rule.minAge !== null || rule.maxAge !== null) && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Age</dt>
                <dd className="text-slate-700">
                  {rule.minAge ?? '—'} to {rule.maxAge ?? '—'}
                </dd>
              </div>
            )}
            {(rule.semesterMin !== null || rule.semesterMax !== null) && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Semester</dt>
                <dd className="text-slate-700">
                  {rule.semesterMin ?? '—'} to {rule.semesterMax ?? '—'}
                </dd>
              </div>
            )}
            {rule.gender && rule.gender !== 'Any' && (
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Gender</dt><dd className="text-slate-700">{rule.gender}</dd></div>
            )}
            {rule.eligibleProvinces?.length > 0 && (
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Eligible provinces</dt><dd className="text-slate-700">{rule.eligibleProvinces.join(', ')}</dd></div>
            )}
            {rule.requiredProgrammes?.length > 0 && (
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Programmes</dt><dd className="text-slate-700">{rule.requiredProgrammes.join(', ')}</dd></div>
            )}
            {rule.domicileDistrict && (
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Domicile district</dt><dd className="text-slate-700">{rule.domicileDistrict}</dd></div>
            )}
            {rule.requiresCnic && (
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">CNIC</dt><dd className="text-slate-700">Required</dd></div>
            )}
            {rule.requiresDomicile && (
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Domicile</dt><dd className="text-slate-700">Required</dd></div>
            )}
          </dl>
          {rule.otherRequirements?.length > 0 && (
            <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-slate-700">
              {rule.otherRequirements.map(requirement => (
                <li key={requirement.label}>
                  <span className="font-medium">{requirement.label}</span>
                  {requirement.description ? ` — ${requirement.description}` : ''}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-primary">Documents to prepare</h2>
        {documents.length ? (
          <ul className="mt-3 space-y-2">
            {documents.map(document => (
              <li key={document.name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-sm">
                <span className="inline-flex items-center gap-2 text-slate-700">
                  <FaFileAlt className="text-secondary" aria-hidden="true" /> {document.name}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${document.mandatory ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-200' : 'bg-slate-100 text-slate-600'}`}>
                  {document.mandatory ? 'Required' : 'Optional'}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-500">No specific documents were published for this listing.</p>
        )}
        <Link
          to={`/student/prepare/${item.id}`}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-white hover:bg-primary"
        >
          <FaClipboardCheck aria-hidden="true" /> Prepare My Application
        </Link>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-primary">How to apply</h2>

        <p className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <FaInfoCircle className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            <strong>Raah-E-Youth Portal does not submit applications on your behalf.</strong> We help you discover the
            opportunity and prepare your documents. You apply directly on the provider&apos;s official website.
          </span>
        </p>

        {item.applicationProcedure && (
          <div className="mt-4">
            <p className="text-sm font-semibold text-primary">Application procedure</p>
            <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{item.applicationProcedure}</p>
          </div>
        )}

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Official source</dt>
            <dd className="mt-0.5">
              {item.sourceUrl ? (
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 break-all font-semibold text-secondary hover:underline"
                >
                  {item.sourceUrl} <FaExternalLinkAlt size={10} aria-hidden="true" />
                </a>
              ) : (
                <span className="text-slate-500">Official source link not published.</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Application page</dt>
            <dd className="mt-0.5">
              {item.applicationUrl ? (
                <a
                  href={item.applicationUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 break-all font-semibold text-secondary hover:underline"
                >
                  {item.applicationUrl} <FaExternalLinkAlt size={10} aria-hidden="true" />
                </a>
              ) : (
                <span className="text-slate-500">Official application link not published.</span>
              )}
            </dd>
          </div>
        </dl>

        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <p className="inline-flex items-center gap-1 font-semibold text-slate-700">
            <FaShieldAlt aria-hidden="true" /> Source verification
          </p>
          <p className="mt-1">
            Status: {verificationLabel}
            {item.sourceCheckedOn ? ` · Checked ${formatDate(item.sourceCheckedOn)}` : ''}
            {item.lastVerifiedAt ? ` · Last verified ${formatDate(item.lastVerifiedAt)}` : ''}
          </p>
        </div>

        {progress && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm">
            <span className="text-slate-600">Your progress:</span>
            <StatusBadge>{PROGRESS_LABELS[progress.status] || progress.status}</StatusBadge>
            {progress.isStudentReported && <span className="text-xs text-slate-500">Student-reported</span>}
            <Link to="/student/applications" className="text-xs font-semibold text-secondary hover:underline">
              Open tracker →
            </Link>
          </div>
        )}
      </section>

      {message && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
      {actionError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{actionError}</p>}

      <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-5">
        <Link
          to={`/student/prepare/${item.id}`}
          className="rounded-lg bg-primary px-5 py-3 font-semibold text-white hover:bg-secondary"
        >
          Prepare My Application
        </Link>

        {item.applicationUrl ? (
          <a
            href={item.applicationUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            onClick={handleApply}
            className="inline-flex items-center gap-2 rounded-lg bg-secondary px-5 py-3 font-semibold text-white hover:bg-primary"
          >
            Apply on Official Website <FaExternalLinkAlt size={12} aria-hidden="true" />
          </a>
        ) : (
          <span
            aria-disabled="true"
            title="The official application link has not been published."
            className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg bg-slate-200 px-5 py-3 font-semibold text-slate-500"
          >
            Apply on Official Website
          </span>
        )}

        <button
          type="button"
          onClick={toggleSaved}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
        >
          {saved ? <FaBookmark aria-hidden="true" /> : <FaRegBookmark aria-hidden="true" />}
          {saved ? 'Saved' : 'Save'}
        </button>

        <Link
          to={`/student/eligibility/${item.id}`}
          className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
        >
          Check eligibility
        </Link>
      </div>

      {!item.applicationUrl && (
        <p className="text-xs text-slate-500">
          The official application link is not published yet. Follow the application procedure above or check the
          official source website.
        </p>
      )}

      <p className="text-xs text-slate-500">
        Always confirm the live opening, eligibility and deadline on the official provider website before applying.
      </p>
    </article>
  );
}
