// src/pages/admin/StudentManagement.jsx
import React, { Fragment, useEffect, useMemo, useState } from 'react';
import { FaSearch, FaChevronDown, FaChevronUp, FaUserGraduate } from 'react-icons/fa';
import { adminService } from '../../services/api';
import ProgressBar from '../../components/ProgressBar';
import EmptyState from '../../components/EmptyState';
import { initials } from '../../utils/format';

const SORTS = [
  ['name', 'Name A–Z'],
  ['applications', 'Most applications'],
  ['completeness', 'Lowest completeness'],
];

export default function StudentManagement() {
  const [students, setStudents] = useState([]);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    let active = true;
    adminService
      .getStudents()
      .then(result => active && setStudents(result))
      .catch(err => active && setError(err.message || 'Could not load students.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const filtered = term
      ? students.filter(student =>
          `${student.name} ${student.email} ${student.city} ${student.education} ${(student.skills || []).join(' ')}`
            .toLowerCase()
            .includes(term),
        )
      : students;
    const copy = [...filtered];
    if (sort === 'applications') copy.sort((a, b) => b.applications - a.applications || a.name.localeCompare(b.name));
    else if (sort === 'completeness') copy.sort((a, b) => a.completeness - b.completeness || a.name.localeCompare(b.name));
    else copy.sort((a, b) => a.name.localeCompare(b.name));
    return copy;
  }, [students, query, sort]);

  const stats = useMemo(() => {
    const withApps = students.filter(student => student.applications > 0).length;
    const average = students.length
      ? Math.round(students.reduce((total, student) => total + student.completeness, 0) / students.length)
      : 0;
    return { withApps, average };
  }, [students]);

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-secondary">People</p>
        <h1 className="mt-1 text-3xl font-bold text-primary">Student management</h1>
        <p className="mt-2 max-w-2xl text-slate-600">Browse registered students, their profile completeness and application activity.</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Summary label="Registered students" value={students.length} />
        <Summary label="Students with applications" value={stats.withApps} />
        <Summary label="Average profile completeness" value={`${stats.average}%`} />
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
        <div className="relative">
          <label htmlFor="students-search" className="sr-only">Search students</label>
          <FaSearch className="absolute left-3 top-3.5 text-slate-400" aria-hidden="true" />
          <input
            id="students-search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search by name, email, city, education or skill"
            className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3"
          />
        </div>
        <select
          aria-label="Sort students"
          value={sort}
          onChange={event => setSort(event.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2.5"
        >
          {SORTS.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      <p role="status" className="text-sm text-slate-500">
        {loading ? 'Loading students…' : `${visible.length} student${visible.length === 1 ? '' : 's'}`}
      </p>

      {loading ? (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2].map(index => (
            <div key={index} className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : visible.length ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">City</th>
                <th className="px-4 py-3 font-semibold">Education</th>
                <th className="px-4 py-3 font-semibold">Skills</th>
                <th className="px-4 py-3 font-semibold">Applications</th>
                <th className="px-4 py-3 font-semibold">Saved</th>
                <th className="px-4 py-3 font-semibold">Profile</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map(student => {
                const expanded = expandedId === student.id;
                return (
                  <Fragment key={student.id}>
                    <tr className="hover:bg-slate-50/70">
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                            {initials(student.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-primary">{student.name}</p>
                            <p className="truncate text-xs text-slate-500">{student.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-slate-600">{student.city}</td>
                      <td className="px-4 py-4 text-slate-600">{student.education}</td>
                      <td className="px-4 py-4 text-slate-600">{student.skills.length}</td>
                      <td className="px-4 py-4">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">{student.applications}</span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">{student.saved}</span>
                      </td>
                      <td className="w-40 px-4 py-4">
                        <ProgressBar
                          value={student.completeness}
                          label="Complete"
                          tone={student.completeness >= 80 ? 'bg-teal-600' : student.completeness >= 50 ? 'bg-amber-500' : 'bg-rose-500'}
                        />
                      </td>
                      <td className="px-4 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : student.id)}
                          aria-expanded={expanded}
                          aria-label={expanded ? `Hide details for ${student.name}` : `Show details for ${student.name}`}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-secondary"
                        >
                          {expanded ? <FaChevronUp /> : <FaChevronDown />}
                        </button>
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="bg-slate-50/80">
                        <td colSpan={8} className="px-4 py-4">
                          <div className="grid gap-4 md:grid-cols-2">
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Skills</p>
                              {student.skills.length ? (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {student.skills.map(skill => (
                                    <span key={skill} className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                                      {skill}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <p className="mt-2 text-sm text-slate-500">No skills added yet.</p>
                              )}
                            </div>
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Account</p>
                              <dl className="mt-2 space-y-1 text-sm text-slate-600">
                                <div className="flex justify-between gap-4"><dt>Account ID</dt><dd className="font-medium">{student.id}</dd></div>
                                <div className="flex justify-between gap-4"><dt>Education</dt><dd className="font-medium">{student.education}</dd></div>
                                <div className="flex justify-between gap-4"><dt>Applications</dt><dd className="font-medium">{student.applications}</dd></div>
                                <div className="flex justify-between gap-4"><dt>Saved listings</dt><dd className="font-medium">{student.saved}</dd></div>
                              </dl>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          icon={<FaUserGraduate />}
          title="No students match this search"
          description="Try a different name, city or skill."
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

function Summary({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-primary">{value}</p>
    </div>
  );
}
