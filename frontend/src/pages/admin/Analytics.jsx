// src/pages/admin/Analytics.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { FaDownload, FaSearch } from 'react-icons/fa';
import { adminService, opportunityService, APPLICATION_STATUSES } from '../../services/api';
import BarChart from '../../components/BarChart';
import LineChart from '../../components/LineChart';
import StatusChart from '../../components/StatusChart';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import { downloadFile, formatDate, toCSV, todayISO } from '../../utils/format';

const VERIFICATION_LABELS = {
  verified: 'Verified',
  pending_review: 'Pending review',
  unverified: 'Unverified',
  rejected: 'Rejected',
  expired: 'Expired',
};

export default function Analytics() {
  const [stats, setStats] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [students, setStudents] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [discovery, setDiscovery] = useState([]);
  const [discoveryLoading, setDiscoveryLoading] = useState(true);
  const [discoveryError, setDiscoveryError] = useState('');

  useEffect(() => {
    let active = true;
    setDiscoveryLoading(true);
    setDiscoveryError('');
    adminService
      .getOpportunityAnalytics({ limit: 20 })
      .then(rows => {
        if (!active) return;
        setDiscovery(Array.isArray(rows) ? rows : []);
      })
      .catch(err => active && setDiscoveryError(err.message || 'Could not load discovery analytics.'))
      .finally(() => active && setDiscoveryLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const load = () => {
      Promise.all([
        adminService.getDashboardStats(),
        opportunityService.getAll(),
        adminService.getApplications(),
        adminService.getStudents(),
      ])
        .then(([nextStats, nextOpportunities, nextApplications, nextStudents]) => {
          if (!active) return;
          setStats(nextStats);
          setOpportunities(nextOpportunities);
          setApplications(nextApplications);
          setStudents(nextStudents);
          setError('');
        })
        .catch(err => active && setError(err.message || 'Could not load analytics.'));
    };
    load();
    window.addEventListener('raahnuma:applications', load);
    window.addEventListener('raahnuma:opportunities', load);
    return () => {
      active = false;
      window.removeEventListener('raahnuma:applications', load);
      window.removeEventListener('raahnuma:opportunities', load);
    };
  }, []);

  const topLocations = useMemo(() => {
    const counts = new Map();
    opportunities.forEach(item => {
      const key = item.location || 'Unspecified';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return [...counts.entries()]
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [opportunities]);

  const applicationsByCategory = useMemo(() => {
    const counts = new Map();
    applications.forEach(application => {
      const category = application.opportunity?.category || 'Removed';
      counts.set(category, (counts.get(category) || 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [applications]);

  const visibleApplications = useMemo(() => {
    const term = query.trim().toLowerCase();
    return applications.filter(application => {
      if (statusFilter && application.status !== statusFilter) return false;
      if (!term) return true;
      const haystack = `${application.student?.name || ''} ${application.student?.email || ''} ${
        application.opportunity?.title || ''
      } ${application.opportunity?.category || ''}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [applications, query, statusFilter]);

  const updateStatus = async (application, status) => {
    setBusyId(application.id);
    setError('');
    setMessage('');
    try {
      const updated = await adminService.updateApplicationStatus(application.id, status);
      setApplications(current =>
        current.map(item => (String(item.id) === String(application.id) ? { ...item, status: updated.status } : item)),
      );
      setMessage(`${application.student?.name || 'Application'} moved to ${status}.`);
    } catch (err) {
      setError(err.message || 'Could not update the application status.');
    } finally {
      setBusyId(null);
    }
  };

  const exportOpportunities = () => {
    if (!opportunities.length) return setError('There are no listings to export.');
    const rows = opportunities.map(item => ({
      id: item.id,
      title: item.title,
      organization: item.organization,
      category: item.category,
      location: item.location,
      deadline: item.deadline || 'Rolling',
      education: item.education,
      minExperienceYears: item.minExperienceYears,
      sourceId: item.sourceId,
      sourceUrl: item.sourceUrl,
      sourceVerified: item.sourceVerified,
      featured: item.featured,
      postedAt: item.postedAt,
    }));
    downloadFile(`raah-e-youth-portal-opportunities-${todayISO()}.csv`, toCSV(rows));
    setMessage('Opportunity CSV downloaded.');
  };

  const exportApplications = () => {
    if (!applications.length) return setError('There are no applications to export.');
    const rows = applications.map(item => ({
      id: item.id,
      student: item.student?.name || '',
      email: item.student?.email || '',
      opportunity: item.opportunity?.title || '',
      category: item.opportunity?.category || '',
      status: item.status,
      appliedAt: item.appliedAt,
    }));
    downloadFile(`raah-e-youth-portal-applications-${todayISO()}.csv`, toCSV(rows));
    setMessage('Applications CSV downloaded.');
  };

  const exportStudents = () => {
    if (!students.length) return setError('There are no students to export.');
    const rows = students.map(item => ({
      id: item.id,
      name: item.name,
      email: item.email,
      city: item.city,
      education: item.education,
      skills: item.skills.join('; '),
      applications: item.applications,
      saved: item.saved,
      completeness: `${item.completeness}%`,
    }));
    downloadFile(`raah-e-youth-portal-students-${todayISO()}.csv`, toCSV(rows));
    setMessage('Student CSV downloaded.');
  };

  if (!stats) {
    return error ? (
      <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-700">{error}</p>
    ) : (
      <p role="status" className="text-slate-500">Loading analytics…</p>
    );
  }

  const statusLabels = Object.keys(stats.statusBreakdown);
  const statusValues = statusLabels.map(status => stats.statusBreakdown[status]);

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Insights</p>
          <h1 className="mt-1 text-3xl font-bold text-primary">Platform analytics</h1>
          <p className="mt-2 text-slate-600">Distribution of listings, application pipeline and downloadable reports.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportOpportunities}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
          >
            <FaDownload aria-hidden="true" /> Opportunities CSV
          </button>
          <button
            type="button"
            onClick={exportApplications}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
          >
            <FaDownload aria-hidden="true" /> Applications CSV
          </button>
          <button
            type="button"
            onClick={exportStudents}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
          >
            <FaDownload aria-hidden="true" /> Students CSV
          </button>
        </div>
      </header>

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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Total listings', stats.totalOpportunities],
          ['Featured listings', stats.featuredOpportunities],
          ['Students', stats.totalStudents],
          ['Applications', stats.applicationsSubmitted],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-primary">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Opportunities by category">
          <BarChart
            labels={stats.categoryBreakdown.map(item => item.category)}
            values={stats.categoryBreakdown.map(item => item.count)}
            ariaLabel="Opportunities by category"
          />
        </Panel>

        <Panel title="Applications by status">
          <StatusChart labels={statusLabels} values={statusValues} ariaLabel="Applications by status" />
        </Panel>

        <Panel title="Applications received" subtitle="Last six months">
          <LineChart
            labels={stats.applicationsOverTime.map(item => item.label)}
            values={stats.applicationsOverTime.map(item => item.count)}
            ariaLabel="Applications received over time"
          />
        </Panel>

        <Panel title="Top locations" subtitle="Listings grouped by stated location">
          {topLocations.length ? (
            <BarChart
              labels={topLocations.map(item => item.location)}
              values={topLocations.map(item => item.count)}
              horizontal
              ariaLabel="Top listing locations"
            />
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">No location data yet.</p>
          )}
        </Panel>

        <Panel title="Applications by category" className="lg:col-span-2">
          {applicationsByCategory.length ? (
            <BarChart
              labels={applicationsByCategory.map(([category]) => category)}
              values={applicationsByCategory.map(([, count]) => count)}
              ariaLabel="Applications by opportunity category"
            />
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">No applications yet.</p>
          )}
        </Panel>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-primary">Discovery analytics</h2>
            <p className="text-sm text-slate-500">
              Top listings by views (server-side, limited to 20). Views and saves are engagement signals — they are not
              applications and do not imply a student applied.
            </p>
          </div>
        </div>

        {discoveryError && (
          <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
            {discoveryError}
          </p>
        )}

        {discoveryLoading ? (
          <p role="status" className="text-sm text-slate-500">
            Loading discovery analytics…
          </p>
        ) : discovery.length ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Title</th>
                  <th className="px-4 py-3 font-semibold">Organization</th>
                  <th className="px-4 py-3 text-right font-semibold">Views</th>
                  <th className="px-4 py-3 text-right font-semibold">Saves</th>
                  <th className="px-4 py-3 text-right font-semibold">Reported applications</th>
                  <th className="px-4 py-3 font-semibold">Verification</th>
                  <th className="px-4 py-3 font-semibold">Last verified</th>
                  <th className="px-4 py-3 font-semibold">Expired</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {discovery.map(row => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="max-w-xs px-4 py-3">
                      <p className="truncate font-semibold text-primary">{row.title}</p>
                      <p className="text-xs text-slate-500">
                        {row.category} · {row.status}
                      </p>
                    </td>
                    <td className="max-w-[14rem] px-4 py-3">
                      <p className="truncate text-slate-600">{row.organization || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-primary">{Number(row.views || 0)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-primary">{Number(row.saves || 0)}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{Number(row.applications || 0)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge>{VERIFICATION_LABELS[row.verificationStatus] || row.verificationStatus || 'Unverified'}</StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {row.lastVerifiedAt ? formatDate(row.lastVerifiedAt) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {row.isExpired ? (
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                          Expired
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Active</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          !discoveryError && (
            <EmptyState
              icon={<FaSearch />}
              title="No engagement recorded yet"
              description="Views and saves will appear here once students start browsing the catalogue."
            />
          )
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-primary">Application pipeline</h2>
            <p className="text-sm text-slate-500">Update a status to keep students informed.</p>
          </div>
          <p role="status" className="text-sm text-slate-500">
            {visibleApplications.length} of {applications.length} shown
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
          <div className="relative">
            <label htmlFor="pipeline-search" className="sr-only">Search applications</label>
            <FaSearch className="absolute left-3 top-3.5 text-slate-400" aria-hidden="true" />
            <input
              id="pipeline-search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search by student or listing"
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2.5"
          >
            <option value="">All statuses</option>
            {APPLICATION_STATUSES.map(status => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </div>

        {visibleApplications.length ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Listing</th>
                  <th className="px-4 py-3 font-semibold">Applied</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleApplications.map(application => (
                  <tr key={application.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-primary">{application.student?.name || 'Unknown student'}</p>
                      <p className="text-xs text-slate-500">{application.student?.email || '—'}</p>
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <p className="truncate text-slate-700">{application.opportunity?.title || 'Listing removed'}</p>
                      <p className="text-xs text-slate-500">{application.opportunity?.category || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(application.appliedAt)}</td>
                    <td className="px-4 py-3"><StatusBadge>{application.status}</StatusBadge></td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Update status for ${application.student?.name || 'application'}`}
                        value={application.status}
                        disabled={busyId === application.id}
                        onChange={event => updateStatus(application, event.target.value)}
                        className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-medium disabled:opacity-50"
                      >
                        {APPLICATION_STATUSES.map(status => (
                          <option key={status} value={status}>{status}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<FaSearch />}
            title="No applications match these filters"
            description="Adjust the search or status filter to see more."
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('');
                }}
                className="rounded-lg bg-primary px-4 py-2 font-semibold text-white"
              >
                Clear filters
              </button>
            }
          />
        )}
      </section>
    </section>
  );
}

function Panel({ title, subtitle, children, className = '' }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      <h2 className="font-bold text-primary">{title}</h2>
      {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}
