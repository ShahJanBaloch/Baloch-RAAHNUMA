// src/pages/student/SkillGap.jsx
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaChartBar, FaExternalLinkAlt } from 'react-icons/fa';
import { studentService } from '../../services/api';
import StatusChart from '../../components/StatusChart';
import BarChart from '../../components/BarChart';

const PRIORITY_TONE = {
  High: 'bg-rose-50 text-rose-800',
  Medium: 'bg-amber-50 text-amber-800',
  Low: 'bg-slate-100 text-slate-700',
};

export default function SkillGap() {
  const [gap, setGap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    studentService
      .getProfile()
      .then(profile => studentService.getSkillGap(profile))
      .then(result => active && setGap(result))
      .catch(err => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <p role="status" className="py-10 text-center">Loading skill analysis…</p>;
  if (error) return <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>;
  if (!gap) return null;

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-primary">Skill gap analysis</h1>
        <p className="mt-2 text-slate-600">
          Compare your profile skills with the skills requested across {gap.opportunityCount} current opportunities
          ({gap.requiredCount} distinct skills).
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold text-primary">Skills coverage</h2>
          <p className="text-sm text-slate-500">How much of the requested skill set you already cover.</p>
          <div className="mt-4">
            <StatusChart
              labels={['In your profile', 'To build']}
              values={[gap.matched_skills.length, gap.missing_skills.length]}
              colors={['#0F766E', '#D6A84F']}
              ariaLabel="Skill coverage chart"
            />
          </div>
          <p className="text-center text-sm text-slate-500">
            {gap.coverage_percentage === null ? 'No requirements to compare' : `${gap.coverage_percentage}% coverage`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold text-primary">Most requested skills</h2>
          <p className="text-sm text-slate-500">Top skills across the current catalogue.</p>
          <div className="mt-4">
            <BarChart
              labels={gap.topSkills.map(item => item.skill)}
              values={gap.topSkills.map(item => item.count)}
              ariaLabel="Most requested skills chart"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold text-primary">Already in your profile</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {gap.matched_skills.length ? (
              gap.matched_skills.map(skill => (
                <span key={skill} className="rounded-full bg-teal-50 px-3 py-1 text-sm text-secondary">{skill}</span>
              ))
            ) : (
              <p className="text-sm text-slate-500">Add your skills to your profile to see matches.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold text-primary">Skills to consider building</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {gap.missing_skills.length ? (
              gap.missing_skills.map(skill => (
                <span key={skill} className="rounded-full bg-amber-50 px-3 py-1 text-sm text-amber-800">{skill}</span>
              ))
            ) : (
              <p className="text-sm text-slate-500">No skill gaps identified. Great coverage!</p>
            )}
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/student/profile" className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">Update profile</Link>
            <Link to="/student/explore" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700">
              <FaChartBar aria-hidden="true" /> Find training
            </Link>
          </div>
        </div>
      </div>

      {gap.recommendations?.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold text-primary">Prioritised learning plan</h2>
          <p className="text-sm text-slate-500">Ordered by how often the skill is requested and how central it is.</p>
          <ul className="mt-4 space-y-3">
            {gap.recommendations.map(item => (
              <li key={item.skill} className="rounded-lg border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-primary">{item.display_name}</p>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${PRIORITY_TONE[item.priority]}`}>
                    {item.priority} priority
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{item.reason}</p>
                {item.resources?.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-3 text-sm">
                    {item.resources.map(resource => (
                      <li key={resource.url}>
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-secondary hover:underline"
                        >
                          {resource.title} · {resource.provider} <FaExternalLinkAlt size={10} aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs text-slate-500">{gap.coverage_note} {gap.disclaimer}</p>
    </section>
  );
}
