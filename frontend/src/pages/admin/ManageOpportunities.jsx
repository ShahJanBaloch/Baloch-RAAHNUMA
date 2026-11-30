// src/pages/admin/ManageOpportunities.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FaSearch, FaPlus, FaTimes, FaStar, FaRegStar, FaCheckCircle, FaExternalLinkAlt, FaExclamationTriangle } from 'react-icons/fa';
import { CATEGORIES, opportunityService } from '../../services/api';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import { deadlineLabel, formatDate } from '../../utils/format';

const VERIFICATION_LABELS = {
  verified: 'Verified',
  pending_review: 'Pending review',
  unverified: 'Unverified',
  rejected: 'Rejected',
  expired: 'Expired',
};

const SORTS = [
  ['relevance', 'Featured first'],
  ['newest', 'Newest'],
  ['deadline', 'Deadline (soonest)'],
  ['title', 'Title A–Z'],
  ['category', 'Category'],
];

export default function ManageOpportunities() {
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('relevance');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const refreshCounts = () => opportunityService.getAll().then(setAllItems).catch(() => setAllItems([]));

  useEffect(() => {
    refreshCounts();
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      opportunityService
        .getAll({ search: query, category, sort })
        .then(result => active && setItems(result))
        .catch(err => active && setError(err.message || 'Could not load opportunities.'))
        .finally(() => active && setLoading(false));
    }, 160);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, category, sort]);

  const counts = useMemo(() => {
    const result = {};
    allItems.forEach(item => {
      result[item.category] = (result[item.category] || 0) + 1;
    });
    return result;
  }, [allItems]);

  const hasFilters = Boolean(query || category || sort !== 'relevance');

  const clearFilters = () => {
    setQuery('');
    setCategory('');
    setSort('relevance');
  };

  const toggleField = async (item, field) => {
    setBusyId(item.id);
    setError('');
    try {
      await opportunityService.update(item.id, { [field]: !item[field] });
      const [filtered] = await Promise.all([
        opportunityService.getAll({ search: query, category, sort }),
        refreshCounts(),
      ]);
      setItems(filtered);
    } catch (err) {
      setError(err.message || 'Could not update this listing.');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async item => {
    if (!window.confirm(`Delete “${item.title}”? This cannot be undone.`)) return;
    setBusyId(item.id);
    setError('');
    try {
      await opportunityService.remove(item.id);
      const [filtered] = await Promise.all([
        opportunityService.getAll({ search: query, category, sort }),
        refreshCounts(),
      ]);
      setItems(filtered);
    } catch (err) {
      setError(err.message || 'Could not delete this listing.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Catalogue</p>
          <h1 className="mt-1 text-3xl font-bold text-primary">Manage opportunities</h1>
          <p className="mt-2 text-slate-600">
            {allItems.length} listing{allItems.length === 1 ? '' : 's'} · {allItems.filter(item => item.sourceVerified).length} verified ·{' '}
            {allItems.filter(item => item.featured).length} featured
          </p>
        </div>
        <Link
          to="/admin/opportunities/add"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-secondary"
        >
          <FaPlus aria-hidden="true" /> Add opportunity
        </Link>
      </header>

      {location.state?.flash && (
        <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm font-medium text-teal-800">
          {location.state.flash}
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_200px_200px]">
          <div className="relative">
            <label htmlFor="manage-search" className="sr-only">Search listings</label>
            <FaSearch className="absolute left-3 top-3.5 text-slate-400" aria-hidden="true" />
            <input
              id="manage-search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search title, organization, skill or tag"
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={category}
            onChange={event => setCategory(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2.5"
          >
            <option value="">All categories</option>
            {CATEGORIES.map(item => (
              <option key={item} value={item}>
                {item} ({counts[item] || 0})
              </option>
            ))}
          </select>

          <select
            aria-label="Sort listings"
            value={sort}
            onChange={event => setSort(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2.5"
          >
            {SORTS.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        {hasFilters && (
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 text-sm font-semibold text-rose-600 hover:underline">
              <FaTimes aria-hidden="true" /> Clear filters
            </button>
          </div>
        )}
      </div>

      <p role="status" className="text-sm text-slate-500">
        {loading ? 'Loading listings…' : `${items.length} result${items.length === 1 ? '' : 's'}`}
      </p>

      {loading ? (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2, 3].map(index => (
            <div key={index} className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : items.length ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Listing</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Deadline</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Promote</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map(item => (
                <tr key={item.id} className="align-top hover:bg-slate-50/70">
                  <td className="max-w-xs px-4 py-4">
                    <p className="font-semibold text-primary">{item.title}</p>
                    <p className="text-xs text-slate-500">{item.organization} · {item.location}</p>
                    <p className="mt-1 text-xs text-slate-400">Listed {formatDate(item.postedAt)}</p>
                  </td>
                  <td className="px-4 py-4">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">{item.category}</span>
                  </td>
                  <td className="px-4 py-4 text-slate-600">{deadlineLabel(item.deadline)}</td>
                  <td className="max-w-[14rem] px-4 py-4">
                    {item.sourceUrl ? (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex max-w-full items-center gap-1 text-xs font-semibold text-secondary hover:underline"
                      >
                        <span className="truncate">{item.sourceId || 'Custom link'}</span>
                        <FaExternalLinkAlt aria-hidden="true" className="shrink-0" />
                      </a>
                    ) : (
                      <span className="text-xs text-amber-700">No link</span>
                    )}
                    <div className="mt-1">
                      <StatusBadge>
                        {VERIFICATION_LABELS[item.verificationStatus] ||
                          (item.sourceVerified ? 'Verified' : 'Unverified')}
                      </StatusBadge>
                    </div>
                    {item.applicationUrl ? (
                      <a
                        href={item.applicationUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 flex items-center gap-1 text-xs font-semibold text-secondary hover:underline"
                      >
                        <FaExternalLinkAlt aria-hidden="true" className="shrink-0" /> Official application link
                      </a>
                    ) : (
                      <p className="mt-1 flex items-start gap-1 text-xs font-semibold text-rose-600">
                        <FaExclamationTriangle aria-hidden="true" className="mt-0.5 shrink-0" /> No official application
                        link
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => toggleField(item, 'sourceVerified')}
                      aria-pressed={item.sourceVerified}
                      className={`mt-1 flex items-center gap-1 text-xs font-semibold disabled:opacity-50 ${
                        item.sourceVerified ? 'text-teal-700' : 'text-slate-400 hover:text-secondary'
                      }`}
                    >
                      <FaCheckCircle aria-hidden="true" />
                      {item.sourceVerified ? 'Verified' : 'Not verified'}
                    </button>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => toggleField(item, 'featured')}
                        aria-pressed={item.featured}
                        className={`inline-flex items-center gap-1 text-xs font-semibold disabled:opacity-50 ${
                          item.featured ? 'text-amber-600' : 'text-slate-400 hover:text-amber-600'
                        }`}
                      >
                        {item.featured ? <FaStar aria-hidden="true" /> : <FaRegStar aria-hidden="true" />}
                        {item.featured ? 'Featured' : 'Feature'}
                      </button>
                      <a
                        href={`/opportunity/${item.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-slate-500 hover:text-secondary"
                      >
                        View public page ↗
                      </a>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex justify-end gap-3">
                      <Link to={`/admin/opportunities/edit/${item.id}`} className="font-semibold text-secondary hover:underline">
                        Edit
                      </Link>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => remove(item)}
                        className="font-semibold text-rose-600 hover:underline disabled:opacity-50"
                      >
                        {busyId === item.id ? 'Working…' : 'Delete'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          icon={<FaSearch />}
          title="No listings match these filters"
          description="Try a different keyword or clear the filters to see the whole catalogue."
          action={
            hasFilters ? (
              <button type="button" onClick={clearFilters} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
                Clear filters
              </button>
            ) : (
              <Link to="/admin/opportunities/add" className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
                Add the first listing
              </Link>
            )
          }
        />
      )}
    </section>
  );
}
