// src/components/StatusBadge.jsx
import React from 'react';

const TONES = {
  Draft: 'bg-slate-100 text-slate-600 ring-slate-200',
  Submitted: 'bg-blue-50 text-blue-700 ring-blue-200',
  'Under Review': 'bg-amber-50 text-amber-800 ring-amber-200',
  Shortlisted: 'bg-violet-50 text-violet-700 ring-violet-200',
  Accepted: 'bg-teal-50 text-teal-700 ring-teal-200',
  Rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
  Withdrawn: 'bg-slate-100 text-slate-500 ring-slate-200',
  Verified: 'bg-teal-50 text-teal-700 ring-teal-200',
  Unverified: 'bg-amber-50 text-amber-800 ring-amber-200',
  Featured: 'bg-amber-100 text-amber-900 ring-amber-200',
  // Eligibility labels (Module 5B).
  Eligible: 'bg-teal-50 text-teal-700 ring-teal-200',
  'Potentially Eligible': 'bg-amber-50 text-amber-800 ring-amber-200',
  'Not Eligible': 'bg-rose-50 text-rose-700 ring-rose-200',
  'Eligibility Unknown': 'bg-slate-100 text-slate-600 ring-slate-200',
  'Profile Required': 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  // External progress statuses (student-reported unless otherwise noted).
  'Not started': 'bg-slate-100 text-slate-600 ring-slate-200',
  'Preparing documents': 'bg-blue-50 text-blue-700 ring-blue-200',
  'Ready to apply': 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  'Applying on provider website': 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  'Applied (student-reported)': 'bg-violet-50 text-violet-700 ring-violet-200',
  'Under provider review': 'bg-amber-50 text-amber-800 ring-amber-200',
  Selected: 'bg-teal-50 text-teal-700 ring-teal-200',
  'Not selected': 'bg-rose-50 text-rose-700 ring-rose-200',
  'Waiting list': 'bg-orange-50 text-orange-700 ring-orange-200',
};

export default function StatusBadge({ children, tone, className = '' }) {
  const label = children ?? tone;
  const style = TONES[label] || 'bg-slate-100 text-slate-600 ring-slate-200';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style} ${className}`}
    >
      {label}
    </span>
  );
}
