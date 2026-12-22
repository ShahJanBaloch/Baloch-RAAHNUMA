// src/pages/student/Dashboard.jsx
// Discovery-first dashboard. Personalised recommendations only appear after the
// profile fields the matching engine depends on are present; until then the
// student sees a profile-completion prompt plus useful catalog context.
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaStar,
  FaSearch,
  FaBookmark,
  FaClipboardList,
  FaArrowRight,
  FaTrashAlt,
  FaUserEdit,
  FaFileAlt,
  FaCheckCircle,
  FaClock,
  FaInfoCircle,
} from 'react-icons/fa';
import OpportunityCard from '../../components/OpportunityCard';
import StatusBadge from '../../components/StatusBadge';
import ProgressBar from '../../components/ProgressBar';
import EmptyState from '../../components/EmptyState';
import { discoveryService, studentService, PROGRESS_LABELS } from '../../services/api';
import { deadlineLabel, formatDate, daysUntil } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';

const ELIGIBILITY_LABELS = {
  ELIGIBLE: 'Eligible',
  POTENTIALLY_ELIGIBLE: 'Potentially Eligible',
  NOT_ELIGIBLE: 'Not Eligible',
  NEEDS_MORE_INFORMATION: 'Eligibility Unknown',
};

const HOW_IT_WORKS = [
  {
    icon: FaUserEdit,
    title: 'Build your profile',
    text: 'Add your education, programme, CGPA, district and skills so eligibility can be assessed accurately.',
  },
  {
    icon: FaStar,
    title: 'Get matched',
    text: 'See opportunities you are eligible for, plus ones that need more information from you.',
  },
  {
    icon: FaFileAlt,
    title: 'Prepare documents',
    text: 'Upload each required document once and reuse it across every opportunity you track.',
  },
  {
    icon: FaCheckCircle,
    title: 'Apply with the provider',
    text: 'Applications are completed with each provider. Record your own progress here; this portal does not submit applications.',
  },
];

function RecommendationTile({ entry, onSave, saved }) {
  const label = ELIGIBILITY_LABELS[entry.eligibilityStatus] || 'Eligibility Unknown';
  return (
    <div className="space-y-2">
      <div className="space-y-1 rounded-lg border border-slate-200 bg-white px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge>{label}</StatusBadge>
          {typeof entry.relevanceScore === 'number' && (
            <span className="text-xs font-semibold text-slate-500">
              Relevance {Math.round(entry.relevanceScore)}%
            </span>
          )}
        </div>
        {entry.explanation && <p className="text-xs text-slate-600">{entry.explanation}</p>}
        {entry.missingRequirements?.length > 0 && (
          <p className="text-xs font-medium text-amber-700">
            Still needed: {entry.missingRequirements.join(', ')}
          </p>
        )}
      </div>
      <OpportunityCard
        opportunity={entry.opportunity}
        detailBase="/student/opportunity"
        onSave={onSave}
        saved={saved}
      />
    </div>
  );
}

function CatalogTile({ opportunity, extra, onSave, saved }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {opportunity.eligibilityLabel?.label ? (
          <StatusBadge>{opportunity.eligibilityLabel.label}</StatusBadge>
        ) : (
          <span />
        )}
        {extra}
      </div>
      <OpportunityCard
        opportunity={opportunity}
        detailBase="/student/opportunity"
        onSave={onSave}
        saved={saved}
      />
    </div>
  );
}

function SectionHeading({ title, to, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-bold text-primary">{title}</h2>
      {to && (
        <Link to={to} className="text-sm font-semibold text-secondary hover:underline">
          {action || 'View all'} →
        </Link>
      )}
    </div>
  );
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const dashboard = await discoveryService.getDashboard();
      setData(dashboard);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSave = async opportunity => {
    setActionError('');
    try {
      await studentService.toggleSaved(opportunity.id);
      await load({ silent: true });
    } catch (err) {
      setActionError(err.message);
    }
  };

  const removeSaved = async opportunity => {
    setActionError('');
    try {
      await studentService.toggleSaved(opportunity.id);
      await load({ silent: true });
    } catch (err) {
      setActionError(err.message);
    }
  };

  if (loading && !data) {
    return <p role="status" className="py-10 text-center text-slate-500">Loading your dashboard…</p>;
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-700">{error}</p>
        <button
          type="button"
          onClick={() => load()}
          className="rounded-lg bg-primary px-4 py-2 font-semibold text-white hover:bg-secondary"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!data) return null;

  const ready = Boolean(data.profile?.ready);
  const completeness = data.profile?.completeness || { percentage: 0, missingRequired: [] };
  const counts = data.counts || {};
  const savedIds = new Set((data.saved || []).map(item => Number(item.id)));
  const firstName = user?.name ? user.name.split(' ')[0] : '';
  const progressItems = data.progress || [];

  const statCards = [
    {
      label: 'Eligible for you',
      value: counts.eligible ?? 0,
      to: '/student/recommended',
      icon: <FaStar />,
      hint: ready ? 'Meet all known criteria' : 'Complete profile to unlock',
    },
    {
      label: 'Explore further',
      value: counts.explore ?? 0,
      to: '/student/recommended',
      icon: <FaSearch />,
      hint: 'Possibly eligible or missing details',
    },
    {
      label: 'Saved opportunities',
      value: counts.saved ?? 0,
      to: '/student/saved',
      icon: <FaBookmark />,
      hint: 'Revisit before applying',
    },
    {
      label: 'Tracked applications',
      value: counts.tracked ?? 0,
      to: '/student/applications',
      icon: <FaClipboardList />,
      hint: 'Student-reported progress',
    },
  ];

  return (
    <section className="space-y-7">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Your opportunity hub</p>
        <h1 className="mt-1 text-3xl font-bold text-primary">
          Welcome{firstName ? `, ${firstName}` : ' back'}
        </h1>
        <p className="mt-2 text-slate-600">
          Discover opportunities, prepare your documents and track your own application progress.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(card => (
          <Link
            key={card.label}
            to={card.to}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-secondary">
              {card.icon}
            </span>
            <p className="mt-3 text-sm text-slate-500">{card.label}</p>
            <p className="mt-1 text-3xl font-bold text-primary">{card.value}</p>
            <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              {card.hint} <FaArrowRight size={9} aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>

      {actionError && (
        <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{actionError}</p>
      )}

      {!ready ? (
        <>
          <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-primary">Complete your profile to unlock personalised recommendations</h2>
                <p className="mt-1 text-sm text-amber-900">
                  We only recommend opportunities when we can check them against your real details — no guesses.
                </p>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                {counts.published ?? 0} published listings
              </span>
            </div>

            <ProgressBar
              value={completeness.percentage || 0}
              label="Profile completeness"
              tone="bg-amber-500"
              className="mt-4"
            />

            {completeness.missingRequired?.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-semibold text-amber-900">Still needed before matches can be calculated:</p>
                <ul className="mt-2 flex flex-wrap gap-2">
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
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/student/profile"
                className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-secondary"
              >
                Complete my profile
              </Link>
              <Link
                to="/student/explore"
                className="rounded-lg border border-amber-300 bg-white px-4 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100"
              >
                Explore All Opportunities
              </Link>
            </div>
          </section>

          <section className="space-y-4">
            <SectionHeading title="Closing soon" to="/student/explore" action="Explore all" />
            {data.closingSoon?.length ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.closingSoon.map(opportunity => (
                  <CatalogTile
                    key={opportunity.id}
                    opportunity={opportunity}
                    extra={
                      <span className="text-xs font-semibold text-rose-600">
                        {opportunity.daysLeft === 0 ? 'Closes today' : `${opportunity.daysLeft} day(s) left`}
                      </span>
                    }
                    onSave={toggleSave}
                    saved={savedIds.has(Number(opportunity.id))}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FaClock />}
                title="Nothing is closing in the next three weeks"
                description="Keep browsing the full catalog — new opportunities are added regularly."
                action={
                  <Link to="/student/explore" className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
                    Explore all opportunities
                  </Link>
                }
              />
            )}
          </section>

          <section className="space-y-4">
            <SectionHeading title="Recently added" to="/student/explore" action="Explore all" />
            {data.recentlyAdded?.length ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.recentlyAdded.map(opportunity => (
                  <CatalogTile
                    key={opportunity.id}
                    opportunity={opportunity}
                    onSave={toggleSave}
                    saved={savedIds.has(Number(opportunity.id))}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FaSearch />}
                title="No recently added listings"
                description="New opportunities will appear here as soon as they are published."
              />
            )}
          </section>
        </>
      ) : (
        <>
          <section className="space-y-4">
            <SectionHeading title="Recommended for You" to="/student/recommended" action="See all matches" />
            <p className="-mt-2 text-sm text-slate-600">
              Only listings that meet all of your known criteria appear here.
            </p>
            {data.eligible?.length ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.eligible.map(entry => (
                  <RecommendationTile
                    key={entry.opportunity.id}
                    entry={entry}
                    onSave={toggleSave}
                    saved={savedIds.has(Number(entry.opportunity.id))}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FaStar />}
                title="No listings currently meet all of your known criteria"
                description="Explore all opportunities or update your profile details — your situation may still be a fit for listings that need more information."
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
            <SectionHeading title="Explore More" to="/student/recommended" action="See all" />
            <p className="-mt-2 text-sm text-slate-600">
              These listings are potentially eligible or need a little more information from your profile.
            </p>
            {data.explore?.length ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.explore.map(entry => (
                  <RecommendationTile
                    key={entry.opportunity.id}
                    entry={entry}
                    onSave={toggleSave}
                    saved={savedIds.has(Number(entry.opportunity.id))}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                Nothing extra to review right now — browse the full catalog to see every published listing.
              </div>
            )}
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <SectionHeading title="Closing soon" to="/student/explore" action="Explore all" />
              <div className="grid gap-5">
                {data.closingSoon?.length ? (
                  data.closingSoon.slice(0, 4).map(opportunity => (
                    <CatalogTile
                      key={opportunity.id}
                      opportunity={opportunity}
                      extra={
                        <span className="text-xs font-semibold text-rose-600">
                          {opportunity.daysLeft === 0 ? 'Closes today' : `${opportunity.daysLeft} day(s) left`}
                        </span>
                      }
                      onSave={toggleSave}
                      saved={savedIds.has(Number(opportunity.id))}
                    />
                  ))
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
                    Nothing closes in the next three weeks.
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <SectionHeading title="Recently added" to="/student/explore" action="Explore all" />
              <div className="grid gap-5">
                {data.recentlyAdded?.length ? (
                  data.recentlyAdded.slice(0, 4).map(opportunity => (
                    <CatalogTile
                      key={opportunity.id}
                      opportunity={opportunity}
                      onSave={toggleSave}
                      saved={savedIds.has(Number(opportunity.id))}
                    />
                  ))
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
                    No newly published listings yet.
                  </p>
                )}
              </div>
            </div>
          </section>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <SectionHeading title="Important deadlines" to="/student/explore" action="Explore" />
          {data.importantDeadlines?.length ? (
            <ul className="mt-3 divide-y divide-slate-100">
              {data.importantDeadlines.map(opportunity => {
                const left = typeof opportunity.daysLeft === 'number' ? opportunity.daysLeft : daysUntil(opportunity.deadline);
                return (
                  <li key={opportunity.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-0">
                      <Link
                        to={`/student/opportunity/${opportunity.id}`}
                        className="truncate text-sm font-semibold text-primary hover:text-secondary"
                      >
                        {opportunity.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {opportunity.organization} · {formatDate(opportunity.deadline)}
                      </p>
                    </div>
                    <span className={`shrink-0 text-xs font-semibold ${left !== null && left <= 7 ? 'text-rose-600' : 'text-slate-600'}`}>
                      {deadlineLabel(opportunity.deadline)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No deadlines in the next three weeks.</p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <SectionHeading title="Saved opportunities" to="/student/saved" action="View all" />
          {data.saved?.length ? (
            <ul className="mt-3 divide-y divide-slate-100">
              {data.saved.map(opportunity => (
                <li key={opportunity.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link
                      to={`/student/opportunity/${opportunity.id}`}
                      className="truncate text-sm font-semibold text-primary hover:text-secondary"
                    >
                      {opportunity.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {opportunity.category} · {deadlineLabel(opportunity.deadline)}
                    </p>
                    {opportunity.eligibilityLabel?.label && (
                      <StatusBadge className="mt-1">{opportunity.eligibilityLabel.label}</StatusBadge>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeSaved(opportunity)}
                    className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Remove ${opportunity.title} from saved`}
                  >
                    <FaTrashAlt aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<FaBookmark />}
              title="No saved opportunities"
              description="Tap the bookmark icon on any listing to keep it here."
              action={
                <Link to="/student/explore" className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
                  Explore opportunities
                </Link>
              }
            />
          )}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <SectionHeading title="Application Preparation Progress" to="/student/applications" action="Open tracker" />
        <p className="mt-1 text-sm text-slate-500">
          Progress is recorded from what you report — Raah-E-Youth Portal does not submit or track applications with providers.
        </p>
        {progressItems.length ? (
          <ul className="mt-4 divide-y divide-slate-100">
            {progressItems.slice(0, 5).map(entry => {
              const readiness = entry.readiness;
              const percent =
                readiness?.percentage ??
                (readiness?.requiredCount
                  ? Math.round((readiness.preparedRequired / readiness.requiredCount) * 100)
                  : null);
              return (
                <li key={entry.id || entry.opportunityId} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to={`/student/prepare/${entry.opportunityId}`}
                      className="font-semibold text-primary hover:text-secondary"
                    >
                      {entry.opportunity?.title || 'Opportunity'}
                    </Link>
                    <StatusBadge>{PROGRESS_LABELS[entry.status] || entry.status}</StatusBadge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {entry.opportunity?.organization || 'Organization'}
                    {entry.opportunity?.deadline ? ` · ${deadlineLabel(entry.opportunity.deadline)}` : ''}
                    {entry.isStudentReported ? ' · Student-reported' : ''}
                  </p>
                  {percent !== null && (
                    <ProgressBar value={percent} label="Documents ready" className="mt-2 max-w-sm" />
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
            You are not preparing any applications yet. Open an opportunity and choose{' '}
            <span className="font-semibold text-slate-700">Prepare My Application</span> to start tracking progress.
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-primary">How it works</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {HOW_IT_WORKS.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-accent">
                    {index + 1}
                  </span>
                  <Icon className="text-secondary" aria-hidden="true" />
                </div>
                <h3 className="mt-2 text-sm font-semibold text-primary">{step.title}</h3>
                <p className="mt-1 text-xs text-slate-600">{step.text}</p>
              </div>
            );
          })}
        </div>
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <FaInfoCircle className="mt-0.5 shrink-0 text-secondary" aria-hidden="true" />
          Raah-E-Youth Portal is a discovery and tracking platform. We may link to provider websites but are independent of them and never
          submit an application on your behalf.
        </p>
      </section>

      {data.disclaimer && <p className="text-xs text-slate-500">{data.disclaimer}</p>}
    </section>
  );
}
