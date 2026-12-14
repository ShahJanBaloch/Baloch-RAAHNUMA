// src/components/OpportunityDetailView.jsx
import React from 'react';
import { Link } from 'react-router-dom';
import { FaCheckCircle, FaExternalLinkAlt, FaMapMarkerAlt, FaClock, FaGraduationCap } from 'react-icons/fa';
import { deadlineLabel } from '../utils/format';
import StatusBadge from './StatusBadge';

export default function OpportunityDetailView({ opportunity, backTo, backLabel = 'Back', actions, extra }) {
  const {
    title,
    organization,
    description,
    category,
    location,
    deadline,
    requiredSkills = [],
    education,
    minExperienceYears = 0,
    sourceUrl,
    sourceVerified,
    tags = [],
    eligibilityNotes,
  } = opportunity;

  return (
    <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
      <Link to={backTo} className="text-sm font-semibold text-secondary hover:underline">
        ← {backLabel}
      </Link>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <StatusBadge tone={category}>{category}</StatusBadge>
        {sourceVerified ? <StatusBadge tone="Verified">Verified source</StatusBadge> : <StatusBadge tone="Unverified">Source pending</StatusBadge>}
        {opportunity.featured && <StatusBadge tone="Featured">Featured</StatusBadge>}
      </div>

      <h1 className="mt-3 text-3xl font-bold leading-tight text-primary">{title}</h1>
      {organization && <p className="mt-2 text-lg font-medium text-slate-600">{organization}</p>}

      <div className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
        <div className="flex items-center gap-2 text-slate-600">
          <FaMapMarkerAlt className="text-secondary" aria-hidden="true" />
          <span>{location || 'Location not specified'}</span>
        </div>
        <div className="flex items-center gap-2 text-slate-600">
          <FaClock className="text-secondary" aria-hidden="true" />
          <span>{deadlineLabel(deadline)}</span>
        </div>
        <div className="flex items-center gap-2 text-slate-600">
          <FaGraduationCap className="text-secondary" aria-hidden="true" />
          <span>{education === 'Any' ? 'Open to all education levels' : `Minimum education: ${education}`}</span>
        </div>
        <div className="flex items-center gap-2 text-slate-600">
          <FaCheckCircle className="text-secondary" aria-hidden="true" />
          <span>{minExperienceYears > 0 ? `${minExperienceYears}+ year(s) experience` : 'No experience required'}</span>
        </div>
      </div>

      <p className="mt-6 whitespace-pre-line text-slate-700">{description}</p>

      <section className="mt-7">
        <h2 className="font-semibold text-primary">Required skills</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {requiredSkills.length ? (
            requiredSkills.map(skill => (
              <span key={skill} className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700">
                {skill}
              </span>
            ))
          ) : (
            <p className="text-sm text-slate-500">No specific skills listed.</p>
          )}
        </div>
      </section>

      {tags.length > 0 && (
        <section className="mt-5">
          <h2 className="font-semibold text-primary">Tags</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {tags.map(tag => (
              <span key={tag} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600">
                #{tag}
              </span>
            ))}
          </div>
        </section>
      )}

      {eligibilityNotes && (
        <p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{eligibilityNotes}</p>
      )}

      <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
        {actions}
        {sourceUrl && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
          >
            Official portal <FaExternalLinkAlt size={12} aria-hidden="true" />
          </a>
        )}
      </div>

      {extra}

      <p className="mt-6 text-xs text-slate-500">
        Raah-E-Youth Portal links to official portals for verification. Always confirm the live opening, eligibility and deadline on the
        source website before applying.
      </p>
    </article>
  );
}
