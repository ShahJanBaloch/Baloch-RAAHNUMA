// src/pages/admin/Dashboard.jsx
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaFolderOpen,
  FaUsers,
  FaFileAlt,
  FaCheckCircle,
  FaExclamationTriangle,
  FaPlus,
  FaChartBar,
  FaEye,
  FaBookmark,
  FaClipboardCheck,
  FaCalendarTimes,
  FaBullhorn,
} from 'react-icons/fa';
import { adminService } from '../../services/api';
import BarChart from '../../components/BarChart';
import LineChart from '../../components/LineChart';
import StatusChart from '../../components/StatusChart';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import { deadlineLabel, formatDate } from '../../utils/format';

const count = value => Number(value) || 0;

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [applications, setApplications] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = () => {
      Promise.all([adminService.getDashboardStats(), adminService.getApplications()])
        .then(([nextStats, nextApplications]) => {
          if (!active) return;
          setStats(nextStats);
          setApplications(nextApplications);
          setError('');
        })
        .catch(err => active && setError(err.message || 'Could not load the dashboard.'));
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

  if (error) {
    return <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-700">{error}</p>;
  }

  if (!stats) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
        {[0, 1, 2, 3].map(index => (
          <div key={index} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: 'Opportunities',
      value: stats.totalOpportunities,
      hint: `${stats.featuredOpportunities} featured`,
      to: '/admin/opportunities',
      icon: <FaFolderOpen />,
      tone: 'bg-teal-50 text-teal-700',
    },
    {
      label: 'Students',
      value: stats.totalStudents,
      hint: 'Registered accounts',
      to: '/admin/students',
      icon: <FaUsers />,
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Applications',
      value: stats.applicationsSubmitted,
      hint: 'Across all students',
      to: '/admin/analytics',
      icon: <FaFileAlt />,
      tone: 'bg-violet-50 text-violet-700',
    },
    {
      label: 'Verified sources',
      value: stats.activeSources,
      hint: stats.unverifiedSources ? `${stats.unverifiedSources} need review` : 'All caught up',
      to: '/admin/verify-sources',
      icon: <FaCheckCircle />,
      tone: 'bg-amber-50 text-amber-700',
    },
  ];

  const discoveryCards = [
    {
      label: 'Published opportunities',
      value: count(stats.publishedOpportunities),
      hint: `of ${count(stats.totalOpportunities)} total listings`,
      to: '/admin/opportunities',
      icon: <FaBullhorn />,
      tone: 'bg-teal-50 text-teal-700',
    },
    {
      label: 'Total views',
      value: count(stats.totalViews),
      hint: 'Engagement signal, not applications',
      to: '/admin/analytics',
      icon: <FaEye />,
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Total saves',
      value: count(stats.totalSaves),
      hint: 'Students keeping listings on hand',
      to: '/admin/analytics',
      icon: <FaBookmark />,
      tone: 'bg-violet-50 text-violet-700',
    },
    {
      label: 'Tracked progress',
      value: count(stats.trackedProgress),
      hint: 'Student-reported records',
      to: '/admin/progress',
      icon: <FaClipboardCheck />,
      tone: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Reported applications',
      value: count(stats.reportedApplications),
      hint: 'Applied on official portals',
      to: '/admin/progress',
      icon: <FaFileAlt />,
      tone: 'bg-cyan-50 text-cyan-700',
    },
    {
      label: 'Expired listings',
      value: count(stats.expiredListings),
      hint: 'Past deadline but still published',
      to: '/admin/opportunities',
      icon: <FaCalendarTimes />,
      tone: 'bg-rose-50 text-rose-700',
    },
    {
      label: 'Pending verification',
      value: count(stats.pendingVerification),
      hint: 'Published, source not checked',
      to: '/admin/verify-sources',
      icon: <FaExclamationTriangle />,
      tone: 'bg-amber-50 text-amber-700',
    },
  ];

  const statusLabels = Object.keys(stats.statusBreakdown);
  const statusValues = statusLabels.map(status => stats.statusBreakdown[status]);
  const recent = applications.slice(0, 5);

  return (
    <section className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Platform overview</p>
          <h1 className="mt-1 text-3xl font-bold text-primary">Admin dashboard</h1>
          <p className="mt-2 text-slate-600">Live snapshot of listings, students and application activity.</p>
        </div>
        <Link
          to="/admin/opportunities/add"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-secondary"
        >
          <FaPlus aria-hidden="true" /> Add opportunity
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(card => (
          <Link
            key={card.label}
            to={card.to}
            className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">{card.label}</p>
                <p className="mt-2 text-3xl font-bold text-primary">{card.value}</p>
              </div>
              <span className={`flex h-10 w-10 items-center justify-center rounded-lg text-lg ${card.tone}`}>
                {card.icon}
              </span>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500 group-hover:text-secondary">{card.hint} →</p>
          </Link>
        ))}
      </div>

      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-primary">Discovery &amp; tracking</h2>
            <p className="text-sm text-slate-500">
              Views and saves show student interest. They are engagement signals, not applications.
            </p>
          </div>
          <Link to="/admin/progress" className="text-sm font-semibold text-secondary hover:underline">
            Progress review →
          </Link>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {discoveryCards.map(card => (
            <Link
              key={card.label}
              to={card.to}
              className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">{card.label}</p>
                  <p className="mt-2 text-3xl font-bold text-primary">{card.value}</p>
                </div>
                <span className={`flex h-10 w-10 items-center justify-center rounded-lg text-lg ${card.tone}`}>
                  {card.icon}
                </span>
              </div>
              <p className="mt-3 text-xs font-medium text-slate-500 group-hover:text-secondary">{card.hint} →</p>
            </Link>
          ))}
        </div>
      </div>

      {stats.unverifiedSources > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
          <p className="flex items-center gap-2 text-sm font-medium text-amber-900">
            <FaExclamationTriangle aria-hidden="true" />
            {stats.unverifiedSources} source portal{stats.unverifiedSources === 1 ? '' : 's'} still need verification.
          </p>
          <Link to="/admin/verify-sources" className="text-sm font-semibold text-amber-900 underline">
            Review sources
          </Link>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Opportunities by category" action={<Link to="/admin/analytics" className="text-sm font-semibold text-secondary hover:underline">Analytics →</Link>}>
          <BarChart
            labels={stats.categoryBreakdown.map(item => item.category)}
            values={stats.categoryBreakdown.map(item => item.count)}
            ariaLabel="Opportunities by category"
          />
        </Panel>

        <Panel title="Application status mix" action={<Link to="/admin/analytics" className="text-sm font-semibold text-secondary hover:underline">Analytics →</Link>}>
          <StatusChart labels={statusLabels} values={statusValues} ariaLabel="Applications by status" />
        </Panel>

        <Panel title="Applications received" subtitle="Last six months" className="lg:col-span-2">
          <LineChart
            labels={stats.applicationsOverTime.map(item => item.label)}
            values={stats.applicationsOverTime.map(item => item.count)}
            ariaLabel="Applications received over the last six months"
          />
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title="Recent applications"
          action={<Link to="/admin/analytics" className="text-sm font-semibold text-secondary hover:underline">Manage →</Link>}
        >
          {recent.length ? (
            <ul className="divide-y divide-slate-100">
              {recent.map(application => (
                <li key={application.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-primary">
                      {application.student?.name || 'Unknown student'}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {application.opportunity?.title || 'Listing removed'} · {formatDate(application.appliedAt, { withYear: false })}
                    </p>
                  </div>
                  <StatusBadge>{application.status}</StatusBadge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">No applications yet.</p>
          )}
        </Panel>

        <Panel
          title="Upcoming deadlines"
          action={<Link to="/admin/opportunities" className="text-sm font-semibold text-secondary hover:underline">All listings →</Link>}
        >
          {stats.upcomingDeadlines.length ? (
            <ul className="divide-y divide-slate-100">
              {stats.upcomingDeadlines.map(opportunity => (
                <li key={opportunity.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <Link to={`/admin/opportunities/edit/${opportunity.id}`} className="min-w-0 text-sm font-semibold text-primary hover:text-secondary">
                    <span className="block truncate">{opportunity.title}</span>
                    <span className="block truncate text-xs font-normal text-slate-500">{opportunity.organization}</span>
                  </Link>
                  <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    {deadlineLabel(opportunity.deadline)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<FaFolderOpen />} title="No upcoming deadlines" description="Every listing is either rolling or closed." />
          )}
        </Panel>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-primary">Admin shortcuts</h2>
            <p className="text-sm text-slate-500">Jump straight into the most common tasks.</p>
          </div>
          <Link to="/admin/analytics" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary">
            <FaChartBar aria-hidden="true" /> Open analytics
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Add a listing', '/admin/opportunities/add'],
            ['Tune eligibility rules', '/admin/rules'],
            ['Review sources', '/admin/verify-sources'],
            ['Review student progress', '/admin/progress'],
            ['Browse students', '/admin/students'],
          ].map(([label, to]) => (
            <Link key={to} to={to} className="rounded-lg bg-slate-50 px-4 py-3 text-sm font-semibold text-primary hover:bg-teal-50 hover:text-secondary">
              {label} →
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Panel({ title, subtitle, action, children, className = '' }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-primary">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}
