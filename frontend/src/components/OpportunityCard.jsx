// src/components/OpportunityCard.jsx
import React from 'react';
import { Link } from 'react-router-dom';
import { FaBookmark, FaRegBookmark, FaMapMarkerAlt, FaCheckCircle } from 'react-icons/fa';
import { deadlineLabel } from '../utils/format';

const CATEGORY_TONES = {
  Scholarship: 'bg-teal-50 text-teal-700 ring-teal-200',
  Internship: 'bg-blue-50 text-blue-700 ring-blue-200',
  Fellowship: 'bg-violet-50 text-violet-700 ring-violet-200',
  Training: 'bg-amber-50 text-amber-800 ring-amber-200',
  Job: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Competition: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export default function OpportunityCard({ opportunity, detailBase = '/opportunity', onSave, saved = false }) {
  const { id, title, organization, category, description, deadline, location, sourceVerified, requiredSkills = [] } = opportunity;

  return (
    <article className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md">
      <div className="mb-3 flex items-start justify-between gap-2">
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${CATEGORY_TONES[category] || 'bg-slate-100 text-slate-600 ring-slate-200'}`}>
          {category}
        </span>
        <div className="flex items-center gap-2">
          {sourceVerified && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700" title="Source verified">
              <FaCheckCircle aria-hidden="true" /> Verified
            </span>
          )}
          {onSave && (
            <button
              type="button"
              onClick={() => onSave(opportunity)}
              aria-pressed={saved}
              aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
              className={`rounded-full p-2 transition ${saved ? 'bg-amber-100 text-amber-700' : 'text-slate-400 hover:bg-slate-100 hover:text-secondary'}`}
            >
              {saved ? <FaBookmark aria-hidden="true" /> : <FaRegBookmark aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>

      <h2 className="text-lg font-semibold leading-snug text-primary">
        <Link to={`${detailBase}/${id}`} className="hover:text-secondary">
          {title}
        </Link>
      </h2>
      {organization && <p className="mt-1 text-sm font-medium text-slate-600">{organization}</p>}
      <p className="mt-2 line-clamp-3 flex-1 text-sm text-slate-600">{description}</p>

      {requiredSkills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {requiredSkills.slice(0, 3).map(skill => (
            <span key={skill} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {skill}
            </span>
          ))}
          {requiredSkills.length > 3 && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
              +{requiredSkills.length - 3}
            </span>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          {location && <><FaMapMarkerAlt aria-hidden="true" /> {location}</>}
        </span>
        <span className="font-medium text-slate-600">{deadlineLabel(deadline)}</span>
      </div>

      <Link className="mt-3 inline-flex items-center font-semibold text-secondary hover:underline" to={`${detailBase}/${id}`}>
        View details <span aria-hidden="true" className="ml-1">→</span>
      </Link>
    </article>
  );
}
