// src/pages/admin/Feedback.jsx
import React, { useEffect, useState } from 'react';
import { adminService } from '../../services/api';
import BarChart from '../../components/BarChart';
import EmptyState from '../../components/EmptyState';

export default function AdminFeedback() {
  const [summary, setSummary] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [analysisError, setAnalysisError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminService
      .getFeedback()
      .then(result => active && setSummary(result))
      .catch(err => active && setError(err.message))
      .finally(() => active && setLoading(false));
    adminService
      .getFeedbackAnalysis()
      .then(result => active && setAnalysis(result))
      .catch(err => active && setAnalysisError(err.message));
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <p role="status" className="py-10 text-center">Loading feedback…</p>;
  if (error) return <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>;
  if (!summary) return null;

  const distribution = summary.satisfactionDistribution || {};

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Product validation</p>
        <h1 className="mt-1 text-3xl font-bold text-primary">Student feedback</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Voluntary feedback collected through the student portal. Comments are anonymous; no names or
          contact details are stored.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Submissions', summary.total],
          ['Average satisfaction', summary.averageSatisfaction === null ? '—' : `${summary.averageSatisfaction}/5`],
          ['Most useful feature', summary.mostUsefulFeature || '—'],
          ['Eligibility clarity', summary.averages?.eligibilityClarity === null ? '—' : `${summary.averages?.eligibilityClarity ?? '—'}/5`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-bold text-primary">{value}</p>
          </div>
        ))}
      </div>

      {summary.total === 0 ? (
        <EmptyState
          title="No feedback yet"
          description="The feedback form is live at /student/feedback. Results appear here once students respond."
        />
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold text-primary">Satisfaction distribution</h2>
              <div className="mt-4">
                <BarChart
                  labels={['1', '2', '3', '4', '5']}
                  values={[1, 2, 3, 4, 5].map(score => distribution[String(score)] || 0)}
                  ariaLabel="Satisfaction rating distribution"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold text-primary">Dimension averages</h2>
              <ul className="mt-4 space-y-2 text-sm text-slate-700">
                {[
                  ['Finding opportunities', summary.averages?.findingEase],
                  ['Understanding eligibility', summary.averages?.eligibilityClarity],
                  ['Checklist usefulness', summary.averages?.checklistUsefulness],
                ].map(([label, value]) => (
                  <li key={label} className="flex items-center justify-between border-b border-slate-100 py-2">
                    <span>{label}</span>
                    <span className="font-semibold text-primary">{value === null || value === undefined ? '—' : `${value}/5`}</span>
                  </li>
                ))}
              </ul>
              {summary.featureCounts?.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Most useful features</p>
                  <ul className="mt-2 space-y-1 text-sm text-slate-700">
                    {summary.featureCounts.map(item => (
                      <li key={item.text} className="flex justify-between"><span>{item.text}</span><span className="font-semibold">{item.count}</span></li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold text-primary">Reported difficulties</h2>
              {summary.commonDifficulties?.length ? (
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  {summary.commonDifficulties.map(item => (
                    <li key={item.text} className="flex justify-between gap-3 border-b border-slate-100 py-2">
                      <span>{item.text}</span>
                      <span className="shrink-0 font-semibold text-primary">{item.count}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500">No difficulties were reported.</p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold text-primary">Recent suggestions</h2>
              {summary.suggestions?.length ? (
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  {summary.suggestions.map(item => (
                    <li key={`${item.createdAt}-${item.text}`} className="border-b border-slate-100 py-2">{item.text}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500">No suggestions submitted yet.</p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-primary">Automated text analysis</h2>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Optional · Python</span>
            </div>
            {analysisError ? (
              <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                Text analysis is unavailable right now: {analysisError}. Frequency counts above are still accurate.
              </p>
            ) : !analysis ? (
              <p className="mt-3 text-sm text-slate-500">Loading analysis…</p>
            ) : (
              <div className="mt-3 space-y-4 text-sm text-slate-700">
                <p>{analysis.summary}</p>
                {analysis.suggestion_themes?.length > 0 && (
                  <div>
                    <p className="font-semibold text-primary">Suggestion themes</p>
                    <ul className="mt-1 space-y-1">
                      {analysis.suggestion_themes.map(theme => (
                        <li key={theme.theme}>
                          <span className="font-semibold">{theme.theme}</span> · {theme.count} response(s)
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {analysis.frequent_terms?.length > 0 && (
                  <p>
                    <span className="font-semibold text-primary">Frequent terms: </span>
                    {analysis.frequent_terms.map(term => `${term.text} (${term.count})`).join(', ')}
                  </p>
                )}
                {analysis.original_suggestions?.length > 0 && (
                  <div>
                    <p className="font-semibold text-primary">Original suggestions</p>
                    <ul className="mt-1 list-inside list-disc space-y-1">
                      {analysis.original_suggestions.map((text, index) => <li key={`${index}-${text.slice(0, 20)}`}>{text}</li>)}
                    </ul>
                  </div>
                )}
                <p className="text-xs text-slate-500">{analysis.disclaimer}</p>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
