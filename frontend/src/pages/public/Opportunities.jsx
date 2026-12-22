// src/pages/public/Opportunities.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaSearch, FaExternalLinkAlt, FaTimes } from 'react-icons/fa';
import { opportunityService, CATEGORIES } from '../../services/api';
import OpportunityCard from '../../components/OpportunityCard';
import EmptyState from '../../components/EmptyState';

const SORTS = [
  ['relevance', 'Recommended'],
  ['deadline', 'Deadline (soonest)'],
  ['newest', 'Newest'],
  ['title', 'Title A–Z'],
];

export default function Opportunities() {
  const [params, setParams] = useSearchParams();
  const queryParam = params.get('search') || '';
  const categoryParam = params.get('category') || '';
  const sortParam = params.get('sort') || 'relevance';

  const [query, setQuery] = useState(queryParam);
  const [category, setCategory] = useState(categoryParam);
  const [sort, setSort] = useState(sortParam);
  const [items, setItems] = useState([]);
  const [all, setAll] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    opportunityService.getAll().then(setAll).catch(() => setAll([]));
  }, []);

  useEffect(() => {
    if (query !== queryParam) setQuery(queryParam);
  }, [queryParam, query]);
  useEffect(() => {
    if (category !== categoryParam) setCategory(categoryParam);
  }, [categoryParam, category]);
  useEffect(() => {
    if (sort !== sortParam) setSort(sortParam);
  }, [sortParam, sort]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      opportunityService
        .getAll({ search: query, category, sort })
        .then(result => active && setItems(result))
        .catch(err => active && setError(err.message))
        .finally(() => active && setLoading(false));
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, category, sort]);

  const counts = useMemo(() => {
    const result = {};
    all.forEach(item => {
      result[item.category] = (result[item.category] || 0) + 1;
    });
    return result;
  }, [all]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const onQueryChange = value => {
    setQuery(value);
    updateParam('search', value);
  };
  const onCategoryChange = value => {
    setCategory(value);
    updateParam('category', value);
  };
  const onSortChange = value => {
    setSort(value);
    updateParam('sort', value === 'relevance' ? '' : value);
  };
  const clearFilters = () => {
    setQuery('');
    setCategory('');
    setSort('relevance');
    setParams({}, { replace: true });
  };

  const hasFilters = Boolean(query || category || sort !== 'relevance');

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Find your next step</p>
        <h1 className="mt-1 text-3xl font-bold text-primary">Explore opportunities</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Browse scholarships, internships, jobs, fellowships, training and competitions. Listings may include links to third-party websites; confirm current details with each provider.
        </p>
      </header>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_200px_200px]">
          <div className="relative">
            <label htmlFor="opportunity-search" className="sr-only">Search opportunities</label>
            <FaSearch className="absolute left-3 top-3.5 text-slate-400" aria-hidden="true" />
            <input
              id="opportunity-search"
              value={query}
              onChange={event => onQueryChange(event.target.value)}
              placeholder="Search by title, organization or skill"
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30"
            />
          </div>
          <label className="sr-only" htmlFor="category-filter">Opportunity category</label>
          <select
            id="category-filter"
            value={category}
            onChange={event => onCategoryChange(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2.5"
          >
            <option value="">All categories</option>
            {CATEGORIES.map(item => (
              <option key={item} value={item}>{item} ({counts[item] || 0})</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="sort-filter">Sort by</label>
          <select
            id="sort-filter"
            value={sort}
            onChange={event => onSortChange(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2.5"
          >
            {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCategoryChange('')}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${!category ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            All ({all.length})
          </button>
          {CATEGORIES.map(item => (
            <button
              key={item}
              type="button"
              onClick={() => onCategoryChange(item === category ? '' : item)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${category === item ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {item} ({counts[item] || 0})
            </button>
          ))}
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-rose-600 hover:underline">
              <FaTimes aria-hidden="true" /> Clear filters
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-slate-500">
          {loading ? 'Searching…' : `${items.length} opportunit${items.length === 1 ? 'y' : 'ies'} found`}
          {category && ` in ${category}`}
          {query && ` for “${query}”`}
        </p>
        <a
          href="https://www.njp.gov.pk/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:underline"
        >
          Live government jobs on NJP <FaExternalLinkAlt size={11} aria-hidden="true" />
        </a>
      </div>

      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map(index => (
            <div key={index} className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white p-5">
              <div className="h-5 w-24 rounded bg-slate-200" />
              <div className="mt-4 h-4 w-3/4 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-full rounded bg-slate-100" />
              <div className="mt-2 h-3 w-5/6 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(item => <OpportunityCard key={item.id} opportunity={item} />)}
        </div>
      ) : (
        <EmptyState
          icon={<FaSearch />}
          title="No matching opportunities"
          description="Try another keyword, category or clear the filters."
          action={
            <button type="button" onClick={clearFilters} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
              Clear filters
            </button>
          }
        />
      )}

      <aside className="rounded-xl border border-teal-200 bg-teal-50 p-5 text-sm text-teal-900">
        <p className="font-semibold">Looking for a government job?</p>
        <p className="mt-1">
          Check the National Job Portal (NJP) for federal vacancies and application information. This is an external website; confirm its current listings and requirements directly with the provider at{' '}
          <a href="https://www.njp.gov.pk/" target="_blank" rel="noreferrer" className="font-semibold underline">
            njp.gov.pk
          </a>
          . Raah-E-Youth Portal is not affiliated with NJP.
        </p>
      </aside>
    </section>
  );
}
