// src/components/ProgressBar.jsx
import React from 'react';

export default function ProgressBar({ value = 0, label, tone = 'bg-secondary', className = '' }) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={className}>
      {label && (
        <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-500">
          <span>{label}</span>
          <span>{safe}%</span>
        </div>
      )}
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuenow={safe}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || 'Progress'}
      >
        <div className={`h-full rounded-full transition-all duration-300 ${tone}`} style={{ width: `${safe}%` }} />
      </div>
    </div>
  );
}
