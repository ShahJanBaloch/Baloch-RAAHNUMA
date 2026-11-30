// src/pages/student/Recommended.jsx
// Personalised recommendations from the discovery engine. Eligibility is only
// shown once the required profile fields exist; otherwise the page explains
// exactly what is missing instead of guessing.
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaStar, FaSearch, FaUserEdit, FaStickyNote, FaCheckCircle } from 'react-icons/fa';
import StatusBadge from '../../components/StatusBadge';
import ProgressBar from '../../components/ProgressBar';
import EmptyState from '../../components/EmptyState';
import EligibilityCriteria from '../../components/EligibilityCriteria';
import { discoveryService } from '../../services/api';
import { deadlineLabel } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';

const ELIGIBILITY_LABELS = {
  ELIGIBLE: 'Eligible',
  POTENTIALLY_ELIGIBLE: 'Potentially Eligible',
  NOT_ELIGIBLE: 'Not Eligible',
  NEEDS_MORE_INFORMATION: 'Eligibility Unknown',
};

function recommendationNoteKey(userId, opportunityId) {
  return `raahnuma.recommendationNote.${userId || 'student'}.${opportunityId}`;
}

function readNote(key) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function RecommendationCard({ entry, userId }) {
  const { opportunity } = entry;
  const label = ELIGIBILITY_LABELS[entry.eligibilityStatus] || 'Eligibility Unknown';
  const noteKey = recommendationNoteKey(userId, opportunity.id);
  const [note, setNote] = useState(() => readNote(noteKey));
  const [noteSaved, setNoteSaved] = useState(false);

  const saveNote = () => {
    try {
      localStorage.setItem(noteKey, note);
      setNoteSaved(true);
      window.setTimeout(() => setNoteSaved(false), 2500);
    } catch {
      setNoteSaved(false);
    }
  };

  const missingFields = [
    ...new Set([
      ...(entry.criteria || [])
        .filter(criterion => criterion.status === 'MISSING_INFORMATION' && criterion.missingField)
        .map(criterion => criterion.missingField),
      ...(entry.missingInformation || []),
    ]),
  ];

  return (
    <article className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <StatusBadge>{label}</StatusBadge>
        {typeof entry.relevanceScore === 'number' && (
          <span className="rounded-full bg-teal-50 px-3 py-0.5 text-xs font-semibold text-secondary ring-1 ring-teal-200">
            Relevance {Math.round(entry.relevanceScore)}%
          </span>
        )}
      </div>

      <h2 className="mt-3 text-lg font-semibold leading-snug text-primary">
        <Link to={`/student/opportunity/${opportunity.id}`} className="hover:text-secondary">
          {opportunity.title}
        </Link>
      </h2>
      <p className="mt-1 text-sm font-medium text-slate-600">
        {opportunity.organization} · {opportunity.category}
      </p>
      <p className="mt-1 text-xs text-slate-500">
        {opportunity.location || opportunity.district || 'Location not specified'} · {deadlineLabel(opportunity.deadline)}
      </p>

      {entry.explanation && <p className="mt-3 flex-1 text-sm text-slate-600">{entry.explanation}</p>}

      {entry.missingRequirements?.length > 0 && (
        <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
          Still needed: {entry.missingRequirements.join(', ')}
        </p>
      )}

      {entry.eligibilityStatus === 'NEEDS_MORE_INFORMATION' && missingFields.length > 0 && (
        <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
          <p className="font-semibold">Add these profile details for an accurate check</p>
          <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs">
            {missingFields.map(field => (
              <li key={field}>{field}</li>
            ))}
          </ul>
          <Link to="/student/profile" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline">
            <FaUserEdit aria-hidden="true" /> Update profile
          </Link>
        </div>
      )}

      <details className="group mt-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
        <summary className="cursor-pointer text-sm font-semibold text-primary marker:text-secondary">
          Why this matches
        </summary>
        <div className="mt-3 space-y-4">
          {entry.matchedFactors?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Matched factors</p>
              <ul className="mt-1 space-y-1 text-sm text-slate-700">
                {entry.matchedFactors.map((factor, index) => (
                  <li key={`${factor.factor}-${index}`} className="flex gap-2">
                    <FaCheckCircle className="mt-1 shrink-0 text-teal-600" aria-hidden="true" />
                    <span>
                      <span className="font-medium capitalize">{String(factor.factor).replace(/_/g, ' ')}</span>
                      {factor.reason ? ` — ${factor.reason}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Eligibility criteria</p>
            <EligibilityCriteria
              criteria={entry.criteria || []}
              missingInformation={entry.missingInformation || []}
              manualReview={entry.manualReview || []}
              className="mt-2"
            />
          </div>
        </div>
      </details>

      <div className="mt-3 rounded-lg border border-slate-200 p-3">
        <label htmlFor={`note-${opportunity.id}`} className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <FaStickyNote aria-hidden="true" /> My note
        </label>
        <textarea
          id={`note-${opportunity.id}`}
          value={note}
          onChange={event => setNote(event.target.value)}
          rows={2}
          placeholder="Why you saved this, questions to ask the provider, next steps…"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={saveNote}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
          >
            Save note
          </button>
          {noteSaved && <span role="status" className="text-xs font-medium text-teal-700">Note saved on this device.</span>}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <Link to={`/student/opportunity/${opportunity.id}`} className="text-sm font-semibold text-secondary hover:underline">
          View details →
        </Link>
        <Link to={`/student/prepare/${opportunity.id}`} className="text-sm font-semibold text-slate-600 hover:text-secondary">
          Prepare application
        </Link>
      </div>
    </article>
  );
}

export default function Recommended() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await discoveryService.getRecommendations();
      setData(result);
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

  if (loading) return <p role="status" className="py-10 text-center text-slate-500">Loading recommendations…</p>;

  if (error) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-700">{error}</p>
        <button type="button" onClick={load} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
          Try again
        </button>
      </div>
    );
  }

  if (!data) return null;

  const completeness = data.profileCompleteness || { percentage: 0, missingRequired: [] };

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-primary">Recommended for me</h1>
          <p className="mt-2 text-slate-600">
            Matches are based on your profile and the criteria published by each provider.
          </p>
        </div>
        <Link
          to="/student/explore"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
        >
          Explore all opportunities
        </Link>
      </header>

      {!data.ready ? (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 shadow-sm">
          <h2 className="text-xl font-bold text-primary">Complete your profile to unlock personalised recommendations</h2>
          <p className="mt-1 text-sm text-amber-900">
            {data.message || 'Complete the highlighted profile fields so eligibility can be assessed without guessing.'}
          </p>
          <ProgressBar
            value={completeness.percentage || 0}
            label="Profile completeness"
            tone="bg-amber-500"
            className="mt-4"
          />
          {completeness.missingRequired?.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {completeness.missingRequired.map(field => (
                <li key={field.key || field.label}>
                  <Link
                    to="/student/profile"
                    className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-sm font-medium text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
                  >
                    <FaUserEdit aria-hidden="true" /> {field.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/student/profile" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-secondary">
              Complete my profile
            </Link>
            <Link
              to="/student/explore"
              className="rounded-lg border border-amber-300 bg-white px-4 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100"
            >
              Browse every opportunity
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-primary">Eligible for you</h2>
              <span className="text-sm text-slate-500">{data.eligible?.length || 0} listing(s)</span>
            </div>
            {data.eligible?.length ? (
              <div className="grid gap-5 xl:grid-cols-2">
                {data.eligible.map(entry => (
                  <RecommendationCard key={entry.opportunity.id} entry={entry} userId={user?.id} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FaStar />}
                title="No listings currently meet all of your known criteria"
                description="This does not mean there are no opportunities for you — explore the full catalog or update your profile, then check again."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link to="/student/explore" className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
                      Explore all opportunities
                    </Link>
                    <Link
                      to="/student/profile"
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
                    >
                      Update profile
                    </Link>
                  </div>
                }
              />
            )}
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-primary">Explore more</h2>
              <span className="text-sm text-slate-500">{data.explore?.length || 0} listing(s)</span>
            </div>
            <p className="-mt-2 text-sm text-slate-600">
              These listings are potentially eligible or need more information before a final check.
            </p>
            {data.explore?.length ? (
              <div className="grid gap-5 xl:grid-cols-2">
                {data.explore.map(entry => (
                  <RecommendationCard key={entry.opportunity.id} entry={entry} userId={user?.id} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FaSearch />}
                title="Nothing extra to review right now"
                description="Every published listing has been assessed against your profile. Browse the full catalog for anything newly added."
                action={
                  <Link to="/student/explore" className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
                    Explore all opportunities
                  </Link>
                }
              />
            )}
          </section>

          {data.notEligibleCount > 0 && (
            <p className="text-sm text-slate-500">
              {data.notEligibleCount} other listing(s) did not meet the published criteria and are not shown here. You can
              still view every listing in Explore.
            </p>
          )}

          {data.missingProfileInformation?.length > 0 && (
            <div className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
              <p className="font-semibold">Improve future matches</p>
              <ul className="mt-1 list-inside list-disc space-y-0.5">
                {data.missingProfileInformation.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <Link to="/student/profile" className="mt-2 inline-block font-semibold text-secondary hover:underline">
                Update profile →
              </Link>
            </div>
          )}
        </>
      )}

      {data.disclaimer && <p className="text-xs text-slate-500">{data.disclaimer}</p>}
      {data.generatedAt && (
        <p className="text-xs text-slate-400">Assessed {new Date(data.generatedAt).toLocaleString()}</p>
      )}
    </section>
  );
}
