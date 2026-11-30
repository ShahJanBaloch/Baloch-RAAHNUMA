// src/pages/student/EligibilityChecker.jsx
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FaCheckCircle, FaExclamationTriangle, FaQuestionCircle, FaMinusCircle, FaExternalLinkAlt } from 'react-icons/fa';
import { opportunityService, studentService, toEngineStudent, EDUCATION_LEVELS } from '../../services/api';
import ErrorAlert from '../../components/ErrorAlert';

const OUTCOMES = {
  ELIGIBLE: { label: 'Eligible on the published criteria', tone: 'border-teal-200 bg-teal-50', badge: 'bg-teal-100 text-teal-900' },
  POTENTIALLY_ELIGIBLE: { label: 'Potentially eligible', tone: 'border-amber-200 bg-amber-50', badge: 'bg-amber-100 text-amber-900' },
  NEEDS_MORE_INFORMATION: { label: 'More information needed', tone: 'border-sky-200 bg-sky-50', badge: 'bg-sky-100 text-sky-900' },
  NOT_ELIGIBLE: { label: 'Not eligible on the published criteria', tone: 'border-rose-200 bg-rose-50', badge: 'bg-rose-100 text-rose-900' },
};

const RULE_ICON = {
  MATCHED: <FaCheckCircle className="mt-0.5 shrink-0 text-teal-600" aria-hidden="true" />,
  FAILED: <FaExclamationTriangle className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />,
  MISSING_INFORMATION: <FaQuestionCircle className="mt-0.5 shrink-0 text-sky-600" aria-hidden="true" />,
  MANUAL_REVIEW: <FaQuestionCircle className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />,
  NOT_APPLICABLE: <FaMinusCircle className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />,
};

const prettyRule = rule => rule.replace(/_/g, ' ');

export default function EligibilityChecker() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [profile, setProfile] = useState(null);
  const [education, setEducation] = useState('Intermediate');
  const [experienceYears, setExperienceYears] = useState(0);
  const [skills, setSkills] = useState([]);
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([opportunityService.getById(id), studentService.getProfile()])
      .then(([opportunity, currentProfile]) => {
        if (!active) return;
        setItem(opportunity);
        setProfile(currentProfile);
        setEducation(currentProfile.education || 'Intermediate');
        setExperienceYears(currentProfile.experienceYears || 0);
        const owned = (currentProfile.skills || []).map(skill => skill.toLowerCase());
        setSkills((opportunity.requiredSkills || []).filter(skill => owned.includes(skill.toLowerCase())));
      })
      .catch(err => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [id]);

  const toggleSkill = skill => {
    setSkills(current => (current.includes(skill) ? current.filter(item => item !== skill) : [...current, skill]));
    setResult(null);
  };

  const check = async event => {
    event.preventDefault();
    setChecking(true);
    setError('');
    try {
      const student = {
        ...toEngineStudent(profile || {}),
        educationLevel: education,
        experienceYears: Number(experienceYears),
        skills,
      };
      const outcome = await studentService.submitEligibility({ opportunityId: id, student });
      setResult(outcome);
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  };

  if (error && !item) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <ErrorAlert message={error} title="Could not load eligibility criteria" />
        <Link to="/student/explore" className="font-semibold text-secondary">← Back to explore</Link>
      </div>
    );
  }
  if (!item) return <p role="status" className="py-10 text-center">Loading eligibility criteria…</p>;

  const required = item.requiredSkills || [];
  const outcome = result ? OUTCOMES[result.status] || OUTCOMES.NEEDS_MORE_INFORMATION : null;

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <Link to={`/student/opportunity/${id}`} className="text-sm font-semibold text-secondary hover:underline">
        ← Opportunity details
      </Link>
      <header>
        <h1 className="text-3xl font-bold text-primary">Eligibility checker</h1>
        <p className="mt-2 text-slate-600">
          {item.title} · Answer the short form to see how well you match the listed requirements.
        </p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
          <span className="rounded-full bg-slate-100 px-2.5 py-1">Min education: {item.education || 'Any'}</span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1">Experience: {item.minExperienceYears || 0}+ yrs</span>
        </div>
      </header>

      <form onSubmit={check} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Highest education
            <select
              value={education}
              onChange={event => { setEducation(event.target.value); setResult(null); }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
            >
              {EDUCATION_LEVELS.filter(level => level !== 'Any').map(level => (
                <option key={level} value={level}>{level}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Years of experience
            <input
              type="number"
              min="0"
              max="40"
              value={experienceYears}
              onChange={event => { setExperienceYears(event.target.value); setResult(null); }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
            />
          </label>
        </div>

        <fieldset>
          <legend className="text-sm font-semibold text-slate-700">Which required skills do you currently have?</legend>
          <p className="mt-1 text-xs text-slate-500">Pre-filled from your profile. Tick or untick to test different scenarios.</p>
          <div className="mt-3 space-y-2">
            {required.length ? (
              required.map(skill => (
                <label key={skill} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={skills.includes(skill)}
                    onChange={() => toggleSkill(skill)}
                    className="h-4 w-4 accent-teal-700"
                  />
                  <span className="text-sm text-slate-700">{skill}</span>
                </label>
              ))
            ) : (
              <p className="text-sm text-slate-500">This listing has no specific skill requirements.</p>
            )}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={checking}
            className="rounded-lg bg-primary px-5 py-3 font-semibold text-white hover:bg-secondary disabled:opacity-60"
          >
            {checking ? 'Checking…' : 'Check eligibility'}
          </button>
          <Link to="/student/profile" className="text-sm font-semibold text-secondary hover:underline">
            Update profile skills
          </Link>
        </div>
      </form>

      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      {result && outcome && (
        <div role="status" className={`space-y-4 rounded-xl border p-5 ${outcome.tone}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-primary">{outcome.label}</h2>
            <span className={`rounded-full px-3 py-1 text-xs font-bold tracking-wide ${outcome.badge}`}>
              {result.status.replace(/_/g, ' ')}
            </span>
          </div>
          <p className="text-sm text-slate-700">{result.summary}</p>

          <ul className="space-y-3">
            {result.results.map(rule => (
              <li key={rule.rule} className="flex gap-3 rounded-lg bg-white/70 p-3">
                {RULE_ICON[rule.status] || RULE_ICON.MANUAL_REVIEW}
                <div className="min-w-0 text-sm">
                  <p className="font-semibold capitalize text-slate-800">
                    {prettyRule(rule.rule)}
                    <span className="ml-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                      {rule.status.replace(/_/g, ' ')}
                    </span>
                  </p>
                  <p className="text-slate-600">{rule.reason}</p>
                  {rule.required && <p className="mt-0.5 text-xs text-slate-500">Required: {rule.required}</p>}
                </div>
              </li>
            ))}
          </ul>

          {result.missing_information?.length > 0 && (
            <div className="rounded-lg bg-white/70 p-3 text-sm text-slate-700">
              <p className="font-semibold">Information still needed</p>
              <ul className="mt-1 list-inside list-disc space-y-1">
                {result.missing_information.map(entry => <li key={entry}>{entry}</li>)}
              </ul>
            </div>
          )}

          {result.manual_review?.length > 0 && (
            <div className="rounded-lg bg-white/70 p-3 text-sm text-slate-700">
              <p className="font-semibold">Confirm with the provider</p>
              <ul className="mt-1 list-inside list-disc space-y-1">
                {result.manual_review.map(entry => <li key={entry}>{entry}</li>)}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Link to={`/student/opportunity/${id}`} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
              Open opportunity
            </Link>
            <Link to="/student/skill-gap" className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700">
              See skill gap
            </Link>
            {result.source_url && (
              <a
                href={result.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm font-semibold text-secondary hover:underline"
              >
                Official source <FaExternalLinkAlt size={11} aria-hidden="true" />
              </a>
            )}
          </div>

          <p className="text-xs text-slate-500">
            {result.disclaimer} {result.source_checked_on ? `Source checked on ${result.source_checked_on}.` : ''}
          </p>
        </div>
      )}
    </section>
  );
}
