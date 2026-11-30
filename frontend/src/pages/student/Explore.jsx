// src/pages/student/Explore.jsx
// Full published catalog. Explore is never restricted by eligibility: every
// listing is shown with a placement label and NOT_ELIGIBLE items stay visible.
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaSearch, FaTimes, FaSlidersH, FaUserEdit } from 'react-icons/fa';
import { opportunityService, studentService, CATEGORIES } from '../../services/api';
import OpportunityCard from '../../components/OpportunityCard';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';

const SORTS = [
  ['newest', 'Newest first'],
  ['deadline', 'Deadline (soonest)'],
  ['title', 'Title A–Z'],
  ['category', 'Category'],
];

const DEFAULT_FILTERS = {
  search: '',
  category: '',
  education: '',
  province: '',
  district: '',
  organization: '',
  programme: '',
  deadline: '',
  recentlyAdded: false,
  sort: 'newest',
};

const uniqueSorted = (list, key) =>
  [...new Set(list.map(item => item[key]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b)));

export default function Explore() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savedIds, setSavedIds] = useState([]);
  const [options, setOptions] = useState({
    provinces: [],
    districts: [],
    organizations: [],
    programmes: [],
    educations: [],
  });

  // Filter option lists are derived once from the published catalog.
  useEffect(() => {
    let active = true;
    opportunityService
      .getAll({ limit: 100, sort: 'title' })
      .then(list => {
        if (!active) return;
        const catalog = Array.isArray(list) ? list : [];
        setOptions({
          provinces: uniqueSorted(catalog, 'province'),
          districts: uniqueSorted(catalog, 'district'),
          organizations: uniqueSorted(catalog, 'organization'),
          educations: uniqueSorted(catalog, 'education'),
          programmes: [
            ...new Set(catalog.flatMap(item => item.eligibility?.requiredProgrammes || [])),
          ].sort((a, b) => String(a).localeCompare(String(b))),
        });
      })
      .catch(() => {});
    studentService.getSaved().then(ids => setSavedIds(ids.map(Number))).catch(() => setSavedIds([]));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      opportunityService
        .getAll({
          search: filters.search,
          category: filters.category,
          education: filters.education,
          province: filters.province,
          district: filters.district,
          organization: filters.organization,
          programme: filters.programme,
          deadline: filters.deadline,
          recentlyAdded: filters.recentlyAdded || undefined,
          sort: filters.sort,
          limit: 100,
        })
        .then(list => {
          if (!active) return;
          setItems(Array.isArray(list) ? list : []);
        })
        .catch(err => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [filters]);

  const update = (key, value) => setFilters(current => ({ ...current, [key]: value }));

  const toggleSave = async item => {
    try {
      const ids = await studentService.toggleSaved(item.id);
      setSavedIds(ids.map(Number));
    } catch (err) {
      setError(err.message);
    }
  };

  const clearFilters = () => setFilters(DEFAULT_FILTERS);

  const hasFilters = useMemo(
    () =>
      Object.keys(DEFAULT_FILTERS).some(key => {
        if (key === 'sort') return filters.sort !== DEFAULT_FILTERS.sort;
        if (key === 'recentlyAdded') return filters.recentlyAdded;
        return filters[key] !== DEFAULT_FILTERS[key];
      }),
    [filters],
  );

  const profileRequired = items.some(item => item.eligibilityLabel?.code === 'PROFILE_REQUIRED');

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-primary">Explore all opportunities</h1>
          <p className="mt-2 text-slate-600">
            Every published listing, whether or not it matches your profile right now. You do not need a complete profile
            to browse.
          </p>
        </div>
        <Link
          to="/student/saved"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
        >
          Saved ({savedIds.length})
        </Link>
      </header>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <FaSlidersH className="text-secondary" aria-hidden="true" /> Filters
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <label htmlFor="explore-search" className="sr-only">Search opportunities</label>
            <FaSearch className="absolute left-3 top-3.5 text-slate-400" aria-hidden="true" />
            <input
              id="explore-search"
              value={filters.search}
              onChange={event => update('search', event.target.value)}
              placeholder="Search by title, organization, skill or tag"
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3"
            />
          </div>

          <label className="block text-xs font-medium text-slate-600">
            Category
            <select
              value={filters.category}
              onChange={event => update('category', event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="">All categories</option>
              {CATEGORIES.map(category => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Education level
            <select
              value={filters.education}
              onChange={event => update('education', event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="">Any education</option>
              {options.educations.map(level => (
                <option key={level} value={level}>{level}</option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Province
            <select
              value={filters.province}
              onChange={event => update('province', event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="">All provinces</option>
              {options.provinces.map(province => (
                <option key={province} value={province}>{province}</option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            District
            <select
              value={filters.district}
              onChange={event => update('district', event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="">All districts</option>
              {options.districts.map(district => (
                <option key={district} value={district}>{district}</option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Organization
            <select
              value={filters.organization}
              onChange={event => update('organization', event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="">All organizations</option>
              {options.organizations.map(organization => (
                <option key={organization} value={organization}>{organization}</option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Programme
            <select
              value={filters.programme}
              onChange={event => update('programme', event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="">All programmes</option>
              {options.programmes.map(programme => (
                <option key={programme} value={programme}>{programme}</option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Deadline
            <select
              value={filters.deadline}
              onChange={event => update('deadline', event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="">Open and closed</option>
              <option value="open">Open only</option>
              <option value="closed">Closed only</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Sort by
            <select
              value={filters.sort}
              onChange={event => update('sort', event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              {SORTS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 self-end rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={filters.recentlyAdded}
              onChange={event => update('recentlyAdded', event.target.checked)}
              className="h-4 w-4 accent-teal-700"
            />
            Added in the last 30 days
          </label>
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-rose-600 hover:underline"
          >
            <FaTimes aria-hidden="true" /> Clear all filters
          </button>
        )}
      </div>

      {profileRequired && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900">
          <span>
            Your profile is not complete enough to label eligibility. Listings are shown with a “Profile Required”
            badge until you add the missing details.
          </span>
          <Link to="/student/profile" className="inline-flex items-center gap-1 font-semibold text-indigo-800 underline">
            <FaUserEdit aria-hidden="true" /> Complete profile
          </Link>
        </div>
      )}

      <p role="status" className="text-sm text-slate-500">
        {loading ? 'Loading opportunities…' : `${items.length} published listing${items.length === 1 ? '' : 's'} shown`}
      </p>

      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map(index => (
            <div key={index} className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white p-5">
              <div className="h-5 w-24 rounded bg-slate-200" />
              <div className="mt-4 h-4 w-3/4 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-full rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(item => (
            <div key={item.id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span title={item.eligibilityLabel?.explanation || ''}>
                  <StatusBadge>{item.eligibilityLabel?.label || 'Eligibility Unknown'}</StatusBadge>
                </span>
                {item.isExpired && (
                  <span className="text-xs font-semibold text-rose-600">Deadline passed</span>
                )}
              </div>
              <OpportunityCard
                opportunity={item}
                detailBase="/student/opportunity"
                onSave={toggleSave}
                saved={savedIds.includes(Number(item.id))}
              />
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FaSearch />}
          title="No listings match these filters"
          description="Your filters returned no published opportunities. This does not mean no opportunities exist — clear the filters or broaden your search."
          action={
            <button
              type="button"
              onClick={clearFilters}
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
