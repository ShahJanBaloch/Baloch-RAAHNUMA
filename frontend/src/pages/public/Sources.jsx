// src/pages/public/Sources.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { FaCheckCircle, FaExternalLinkAlt, FaSearch } from 'react-icons/fa';
import { opportunityService, CATEGORIES } from '../../services/api';
import EmptyState from '../../components/EmptyState';

export default function Sources() {
  const [sources, setSources] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    opportunityService
      .getSources()
      .then(items => active && setSources(items))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return sources.filter(item => {
      const matchesCategory = !category || item.category === category;
      const haystack = `${item.name} ${item.operator} ${item.description} ${item.region}`.toLowerCase();
      return matchesCategory && (!term || haystack.includes(term));
    });
  }, [sources, query, category]);

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Verification library</p>
        <h1 className="mt-1 text-3xl font-bold text-primary">Verified opportunity portals</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          These are the official platforms Raah-E-Youth Portal links to. Open any portal to browse live openings and verify details directly
          at the source.
        </p>
      </header>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_220px]">
        <div className="relative">
          <label htmlFor="source-search" className="sr-only">Search portals</label>
          <FaSearch className="absolute left-3 top-3.5 text-slate-400" aria-hidden="true" />
          <input
            id="source-search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search NJP, HEC, BEEF, NAVTTC…"
            className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3"
          />
        </div>
        <label className="sr-only" htmlFor="source-category">Filter by category</label>
        <select
          id="source-category"
          value={category}
          onChange={event => setCategory(event.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2.5"
        >
          <option value="">All categories</option>
          {CATEGORIES.map(item => <option key={item}>{item}</option>)}
        </select>
      </div>

      <p className="text-sm text-slate-500">
        Showing {filtered.length} of {sources.length} portals
      </p>

      {loading ? (
        <p role="status" className="py-10 text-center text-slate-500">Loading portals…</p>
      ) : filtered.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(portal => (
            <article key={portal.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold text-primary">{portal.name}</h2>
                {portal.verified ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-teal-700">
                    <FaCheckCircle aria-hidden="true" /> Verified
                  </span>
                ) : (
                  <span className="shrink-0 text-xs font-semibold text-amber-700">Pending</span>
                )}
              </div>
              <p className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-400">{portal.operator}</p>
              <p className="mt-2 flex-1 text-sm text-slate-600">{portal.description}</p>
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <span className="rounded-full bg-slate-100 px-2 py-0.5">{portal.category}</span>
                <span>{portal.region}</span>
              </div>
              <a
                href={portal.url}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-secondary hover:underline"
              >
                Visit official portal <FaExternalLinkAlt size={11} aria-hidden="true" />
              </a>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FaSearch />}
          title="No portals match this search"
          description="Try a different keyword or category."
          action={
            <button
              type="button"
              onClick={() => { setQuery(''); setCategory(''); }}
              className="rounded-lg bg-primary px-4 py-2 font-semibold text-white"
            >
              Clear filters
            </button>
          }
        />
      )}
    </section>
  );
}
