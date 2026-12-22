// src/pages/public/About.jsx
import React from 'react';
import { Link } from 'react-router-dom';
import { FaCheckCircle, FaExternalLinkAlt } from 'react-icons/fa';

const PORTALS = [
  ['National Job Portal (NJP)', 'https://www.njp.gov.pk/'],
  ['HEC Scholarship Portal', 'https://scholarship.hec.gov.pk/'],
  ['BEEF Balochistan', 'https://beef.org.pk/'],
  ['BPSC', 'https://www.bpsc.gob.pk/'],
  ['NAVTTC', 'https://navttc.gov.pk/'],
];

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="inline-flex w-fit rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand">
          <img
            src="/images/brand/raah-e-youth-portal-emblem.png"
            alt="Raah-E-Youth Portal emblem"
            className="h-20 w-20 object-contain"
          />
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-secondary">About</p>
          <h1 className="mt-1 text-3xl font-bold text-primary sm:text-4xl">Raah-E-Youth Portal</h1>
          <p className="mt-3 text-lg text-slate-600">
            A Balochistan youth opportunity and guidance platform — a single place to discover, evaluate and track
            opportunities for students, graduates and job seekers.
          </p>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold text-primary">Our mission</h2>
        <p className="mt-2 text-slate-700">
          Turn talent into opportunity. We connect young people in Balochistan with scholarships, internships, government jobs,
          fellowships, training programmes and competitions — then help them check eligibility, prepare and track their own
          applications.
        </p>
        <ul className="mt-4 space-y-3 text-slate-700">
          {[
            'Opportunity listings may include links to external provider websites.',
            'A rule-based eligibility checker based on education, experience and required skills.',
            'Application checklists, deadline reminders and progress tracking.',
            'Skill-gap analysis that shows what to build next.',
          ].map(item => (
            <li key={item} className="flex gap-3">
              <FaCheckCircle className="mt-1 shrink-0 text-secondary" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold text-primary">About external sources</h2>
        <p className="mt-2 text-slate-700">
          Raah-E-Youth Portal is independent of the organizations listed below. Links are provided for convenience and do not
          imply endorsement, partnership or verification of current content. We do not submit applications to providers. Check
          each provider&apos;s website for current opportunities, eligibility and deadlines.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {PORTALS.map(([name, url]) => (
            <a
              key={name}
              href={url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 hover:border-secondary hover:text-secondary"
            >
              {name} <FaExternalLinkAlt size={12} aria-hidden="true" />
            </a>
          ))}
        </div>
        <Link to="/sources" className="mt-4 inline-block font-semibold text-secondary hover:underline">
          Browse external sources →
        </Link>
      </section>

      <section className="rounded-2xl bg-primary p-6 text-white">
        <h2 className="text-xl font-bold">Demo access</h2>
        <p className="mt-2 text-slate-200">
          This build runs on the live Express API and MySQL database. The seeded accounts below are for demonstration only.
        </p>
        <ul className="mt-3 space-y-1 text-sm text-slate-200">
          <li>Student — <span className="font-mono text-accent">student@raahnumah.pk</span> / <span className="font-mono text-accent">student123</span></li>
          <li>Admin — <span className="font-mono text-accent">admin@raahnumah.pk</span> / <span className="font-mono text-accent">admin123</span></li>
        </ul>
        <Link to="/login" className="mt-4 inline-block rounded-lg bg-accent px-5 py-2.5 font-bold text-primary hover:bg-white">
          Log in to explore
        </Link>
      </section>
    </div>
  );
}
