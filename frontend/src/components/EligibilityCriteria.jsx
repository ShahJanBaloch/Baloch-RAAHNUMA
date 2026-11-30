// src/components/EligibilityCriteria.jsx
// Shared presenter for per-criterion eligibility assessments returned by the
// discovery API (MATCHED / FAILED / MISSING_INFORMATION / MANUAL_REVIEW /
// NOT_APPLICABLE). Used by the dashboard, recommendations, detail and prepare
// flows so the explanation is worded consistently everywhere.
import React from 'react';
import {
  FaCheckCircle,
  FaExclamationTriangle,
  FaQuestionCircle,
  FaInfoCircle,
  FaMinusCircle,
} from 'react-icons/fa';

const META = {
  MATCHED: {
    label: 'Met',
    icon: FaCheckCircle,
    iconTone: 'text-teal-600',
    badge: 'bg-teal-50 text-teal-700 ring-teal-200',
  },
  FAILED: {
    label: 'Not met',
    icon: FaExclamationTriangle,
    iconTone: 'text-rose-600',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
  MISSING_INFORMATION: {
    label: 'Needs information',
    icon: FaQuestionCircle,
    iconTone: 'text-sky-600',
    badge: 'bg-sky-50 text-sky-700 ring-sky-200',
  },
  MANUAL_REVIEW: {
    label: 'Confirm with provider',
    icon: FaInfoCircle,
    iconTone: 'text-amber-600',
    badge: 'bg-amber-50 text-amber-800 ring-amber-200',
  },
  NOT_APPLICABLE: {
    label: 'Not applicable',
    icon: FaMinusCircle,
    iconTone: 'text-slate-400',
    badge: 'bg-slate-100 text-slate-600 ring-slate-200',
  },
};

export const humanizeRule = value =>
  String(value || 'Criterion')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, character => character.toUpperCase());

const displayValue = value => {
  if (value === null || value === undefined || value === '') return '';
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
};

export default function EligibilityCriteria({
  criteria = [],
  missingInformation = [],
  manualReview = [],
  className = '',
}) {
  if (!criteria.length && !missingInformation.length && !manualReview.length) {
    return (
      <p className={`text-sm text-slate-500 ${className}`}>
        No eligibility criteria were published for this opportunity.
      </p>
    );
  }

  return (
    <div className={`space-y-3 ${className}`}>
      {criteria.length > 0 && (
        <ul className="space-y-2">
          {criteria.map((criterion, index) => {
            const meta = META[criterion.status] || META.MANUAL_REVIEW;
            const Icon = meta.icon;
            const required = displayValue(criterion.required);
            const studentValue = displayValue(criterion.studentValue);
            return (
              <li
                key={`${criterion.rule || 'criterion'}-${index}`}
                className="flex gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3"
              >
                <Icon className={`mt-0.5 shrink-0 ${meta.iconTone}`} aria-hidden="true" />
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-800">{humanizeRule(criterion.rule)}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.badge}`}>
                      {meta.label}
                    </span>
                  </div>
                  {criterion.reason && <p className="mt-0.5 text-slate-600">{criterion.reason}</p>}
                  {(required || studentValue) && (
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-500">
                      {required && <span>Required: {required}</span>}
                      {studentValue && <span>Your profile: {studentValue}</span>}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {missingInformation.length > 0 && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
          <p className="font-semibold">Information still needed</p>
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            {missingInformation.map((entry, index) => (
              <li key={`${entry}-${index}`}>{entry}</li>
            ))}
          </ul>
        </div>
      )}

      {manualReview.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Confirm with the provider</p>
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            {manualReview.map((entry, index) => (
              <li key={`${entry}-${index}`}>{entry}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
