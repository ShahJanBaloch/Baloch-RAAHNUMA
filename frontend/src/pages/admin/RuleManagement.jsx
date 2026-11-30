// src/pages/admin/RuleManagement.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaSearch, FaSave } from 'react-icons/fa';
import { EDUCATION_LEVELS, opportunityService } from '../../services/api';
import EmptyState from '../../components/EmptyState';

const parseList = value =>
  String(value || '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

export default function RuleManagement() {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    opportunityService
      .getAll({ sort: 'title' })
      .then(result => active && setItems(result))
      .catch(err => active && setError(err.message || 'Could not load eligibility rules.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return items;
    return items.filter(item =>
      `${item.title} ${item.organization} ${item.category}`.toLowerCase().includes(term),
    );
  }, [items, query]);

  const stats = useMemo(
    () => ({
      withSkills: items.filter(item => (item.requiredSkills || []).length).length,
      withExperience: items.filter(item => Number(item.minExperienceYears) > 0).length,
      withEducation: items.filter(item => item.education && item.education !== 'Any').length,
    }),
    [items],
  );

  const save = async (id, data) => {
    setError('');
    setMessage('');
    const updated = await opportunityService.update(id, data);
    setItems(current => current.map(item => (String(item.id) === String(id) ? updated : item)));
    setMessage(`Rules saved for “${updated.title}”.`);
  };

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Eligibility</p>
        <h1 className="mt-1 text-3xl font-bold text-primary">Eligibility rules</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          These rules drive the student eligibility checker. Skills are matched case-insensitively; education is compared by level and
          experience in whole years.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ['Listings with skill rules', stats.withSkills, items.length],
          ['Listings with education rules', stats.withEducation, items.length],
          ['Listings with experience rules', stats.withExperience, items.length],
        ].map(([label, value, total]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-primary">
              {value}
              <span className="text-sm font-medium text-slate-400"> / {total}</span>
            </p>
          </div>
        ))}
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

      <div className="relative max-w-md">
        <label htmlFor="rules-search" className="sr-only">Search listings</label>
        <FaSearch className="absolute left-3 top-3.5 text-slate-400" aria-hidden="true" />
        <input
          id="rules-search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Search listings by title or organization"
          className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3"
        />
      </div>

      {loading ? (
        <p role="status" className="text-slate-500">Loading rules…</p>
      ) : filtered.length ? (
        <div className="space-y-4">
          {filtered.map(item => (
            <RuleRow key={item.id} item={item} onSave={save} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FaSearch />}
          title="No listings match this search"
          description="Clear the search to edit rules for every listing."
          action={
            <button type="button" onClick={() => setQuery('')} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
              Clear search
            </button>
          }
        />
      )}
    </section>
  );
}

function RuleRow({ item, onSave }) {
  const [skills, setSkills] = useState((item.requiredSkills || []).join(', '));
  const [education, setEducation] = useState(item.education || 'Any');
  const [experience, setExperience] = useState(String(item.minExperienceYears ?? 0));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async event => {
    event.preventDefault();
    setError('');
    const years = Number(experience);
    if (!Number.isInteger(years) || years < 0 || years > 40) {
      setError('Experience must be a whole number between 0 and 40.');
      return;
    }
    setSaving(true);
    try {
      await onSave(item.id, {
        requiredSkills: parseList(skills),
        education,
        minExperienceYears: years,
      });
    } catch (err) {
      setError(err.message || 'Could not save these rules.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate font-semibold text-primary">{item.title}</h2>
          <p className="text-xs text-slate-500">
            {item.category} · {item.organization} ·{' '}
            <Link to={`/admin/opportunities/edit/${item.id}`} className="font-semibold text-secondary hover:underline">
              edit listing
            </Link>
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-60"
        >
          <FaSave aria-hidden="true" /> {saving ? 'Saving…' : 'Save rules'}
        </button>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[2fr_180px_160px]">
        <label className="block text-sm font-medium text-slate-700">
          Required skills
          <input
            value={skills}
            onChange={event => setSkills(event.target.value)}
            placeholder="Python, Communication, Excel"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          />
          <span className="mt-1 block text-xs text-slate-400">Comma separated. Leave blank for no skill requirement.</span>
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Minimum education
          <select
            value={education}
            onChange={event => setEducation(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          >
            {EDUCATION_LEVELS.map(level => (
              <option key={level} value={level}>{level}</option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Experience (years)
          <input
            type="number"
            min="0"
            max="40"
            step="1"
            value={experience}
            onChange={event => setExperience(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          />
        </label>
      </div>

      {error && <p role="alert" className="mt-2 text-sm font-medium text-rose-600">{error}</p>}
    </form>
  );
}
