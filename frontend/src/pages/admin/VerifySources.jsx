// src/pages/admin/VerifySources.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { FaCheckCircle, FaExclamationTriangle, FaSearch, FaExternalLinkAlt } from 'react-icons/fa';
import { opportunityService } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';

export default function VerifySources() {
  const [sources, setSources] = useState([]);
  const [listings, setListings] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([opportunityService.getSources(), opportunityService.getAll()])
      .then(([nextSources, nextListings]) => {
        if (!active) return;
        setSources(nextSources);
        setListings(nextListings);
      })
      .catch(err => active && setError(err.message || 'Could not load sources.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const term = query.trim().toLowerCase();

  const visibleSources = useMemo(
    () =>
      sources.filter(source =>
        `${source.name} ${source.operator} ${source.category} ${source.region} ${source.url}`.toLowerCase().includes(term),
      ),
    [sources, term],
  );

  const visibleListings = useMemo(
    () =>
      listings.filter(listing =>
        `${listing.title} ${listing.organization} ${listing.sourceId} ${listing.sourceUrl}`.toLowerCase().includes(term),
      ),
    [listings, term],
  );

  const sourceVerified = sources.filter(source => source.verified).length;
  const listingVerified = listings.filter(listing => listing.sourceVerified).length;
  const missingLinks = listings.filter(listing => !listing.sourceUrl).length;

  const toggleSource = async source => {
    setBusyKey(`source-${source.id}`);
    setError('');
    setMessage('');
    try {
      const updated = await opportunityService.setSourceVerified(source.id, !source.verified);
      setSources(current => current.map(item => (item.id === source.id ? { ...item, ...updated } : item)));
      setMessage(`${source.name} marked ${updated.verified ? 'verified' : 'unverified'}.`);
    } catch (err) {
      setError(err.message || 'Could not update this source.');
    } finally {
      setBusyKey('');
    }
  };

  const toggleListing = async listing => {
    setBusyKey(`listing-${listing.id}`);
    setError('');
    setMessage('');
    try {
      const payload = listing.sourceVerified
        ? { status: 'unverified' }
        : {
            status: 'verified',
            sourceUrl: listing.sourceUrl,
            sourceCheckedOn: new Date().toISOString().slice(0, 10),
          };
      if (!listing.sourceVerified && !listing.sourceUrl) {
        setError('Add the original source URL before verifying this listing.');
        return;
      }
      const updated = await opportunityService.verifyListing(listing.id, payload);
      setListings(current => current.map(item => (String(item.id) === String(listing.id) ? updated : item)));
      setMessage(`${listing.title} marked ${updated.sourceVerified ? 'verified' : 'unverified'}.`);
    } catch (err) {
      setError(err.message || 'Could not update this listing.');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Trust & safety</p>
        <h1 className="mt-1 text-3xl font-bold text-primary">Verify sources</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Review each source and record whether a listing appears supported by the information available. This internal review does not imply affiliation with a provider or guarantee that an opportunity is currently open.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Official portals</p>
          <p className="mt-1 text-2xl font-bold text-primary">
            {sourceVerified}<span className="text-sm font-medium text-slate-400"> / {sources.length} verified</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Listings</p>
          <p className="mt-1 text-2xl font-bold text-primary">
            {listingVerified}<span className="text-sm font-medium text-slate-400"> / {listings.length} verified</span>
          </p>
        </div>
        <div className={`rounded-xl border p-4 ${missingLinks ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'}`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Needs attention</p>
          <p className={`mt-1 flex items-center gap-2 text-2xl font-bold ${missingLinks ? 'text-amber-800' : 'text-primary'}`}>
            {missingLinks ? <FaExclamationTriangle aria-hidden="true" /> : <FaCheckCircle className="text-teal-600" aria-hidden="true" />}
            {missingLinks}
            <span className="text-sm font-medium text-slate-500">listing{missingLinks === 1 ? '' : 's'} without a link</span>
          </p>
        </div>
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
        <label htmlFor="sources-search" className="sr-only">Search sources and listings</label>
        <FaSearch className="absolute left-3 top-3.5 text-slate-400" aria-hidden="true" />
        <input
          id="sources-search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Search portals or listings"
          className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3"
        />
      </div>

      {loading ? (
        <p role="status" className="text-slate-500">Loading sources…</p>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-primary">Official portals ({visibleSources.length})</h2>
            {visibleSources.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {visibleSources.map(source => (
                  <article key={source.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-primary">{source.name}</h3>
                        <p className="text-xs text-slate-500">{source.operator} · {source.region}</p>
                      </div>
                      <StatusBadge tone={source.verified ? 'Verified' : 'Unverified'}>{source.verified ? 'Verified' : 'Unverified'}</StatusBadge>
                    </div>
                    <p className="mt-2 flex-1 text-sm text-slate-600">{source.description}</p>
                    <p className="mt-2 text-xs font-medium text-slate-500">{source.category}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline"
                      >
                        Open portal <FaExternalLinkAlt aria-hidden="true" className="text-xs" />
                      </a>
                      <button
                        type="button"
                        disabled={busyKey === `source-${source.id}`}
                        onClick={() => toggleSource(source)}
                        className={`ml-auto rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                          source.verified
                            ? 'border border-slate-300 text-slate-600 hover:border-amber-400 hover:text-amber-700'
                            : 'bg-primary text-white hover:bg-secondary'
                        }`}
                      >
                        {busyKey === `source-${source.id}` ? 'Saving…' : source.verified ? 'Mark unverified' : 'Mark verified'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState icon={<FaSearch />} title="No portals match this search" description="Try a different keyword." />
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-primary">Listing links ({visibleListings.length})</h2>
            {visibleListings.length ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Listing</th>
                      <th className="px-4 py-3 font-semibold">Source link</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleListings.map(listing => (
                      <tr key={listing.id} className="hover:bg-slate-50/70">
                        <td className="max-w-xs px-4 py-4">
                          <p className="font-semibold text-primary">{listing.title}</p>
                          <p className="text-xs text-slate-500">{listing.organization} · {listing.category}</p>
                        </td>
                        <td className="max-w-[16rem] px-4 py-4">
                          {listing.sourceUrl ? (
                            <a
                              href={listing.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex max-w-full items-center gap-1 text-xs font-semibold text-secondary hover:underline"
                            >
                              <span className="truncate">{listing.sourceUrl}</span>
                              <FaExternalLinkAlt aria-hidden="true" className="shrink-0" />
                            </a>
                          ) : (
                            <span className="text-xs font-medium text-amber-700">No link attached</span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge tone={listing.sourceVerified ? 'Verified' : 'Unverified'}>
                            {listing.sourceVerified ? 'Verified' : 'Unverified'}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <button
                            type="button"
                            disabled={!listing.sourceUrl || busyKey === `listing-${listing.id}`}
                            onClick={() => toggleListing(listing)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                              listing.sourceVerified
                                ? 'border border-slate-300 text-slate-600 hover:border-amber-400 hover:text-amber-700'
                                : 'bg-primary text-white hover:bg-secondary'
                            }`}
                          >
                            {busyKey === `listing-${listing.id}` ? 'Saving…' : listing.sourceVerified ? 'Mark unverified' : 'Mark verified'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState icon={<FaSearch />} title="No listings match this search" description="Try a different keyword." />
            )}
          </section>
        </>
      )}
    </section>
  );
}
