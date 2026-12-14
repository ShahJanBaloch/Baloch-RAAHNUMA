// src/layouts/PublicLayout.jsx
import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import PublicNavbar from '../components/PublicNavbar';

export default function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-text">
      <PublicNavbar />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-7xl px-4 py-8">
          <Outlet />
        </div>
      </main>
      <footer className="bg-primary text-slate-200">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="inline-flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
              <img
                src="/images/brand/raah-e-youth-portal-emblem.png"
                alt=""
                aria-hidden="true"
                className="h-16 w-16 shrink-0"
              />
              <span className="max-w-48 text-lg font-bold leading-tight text-primary">Raah-E-Youth Portal</span>
            </div>
            <p className="mt-3 text-sm text-slate-300">
              Raah-E-Youth Portal is a Balochistan youth opportunity and guidance platform. Verified scholarships, internships,
              jobs, fellowships, training and competitions in one place.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Explore</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/opportunities" className="hover:text-accent">All opportunities</Link></li>
              <li><Link to="/opportunities?category=Scholarship" className="hover:text-accent">Scholarships</Link></li>
              <li><Link to="/opportunities?category=Internship" className="hover:text-accent">Internships</Link></li>
              <li><Link to="/opportunities?category=Job" className="hover:text-accent">Jobs</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Verified portals</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li><a href="https://www.njp.gov.pk/" target="_blank" rel="noreferrer" className="hover:text-accent">National Job Portal ↗</a></li>
              <li><a href="https://scholarship.hec.gov.pk/" target="_blank" rel="noreferrer" className="hover:text-accent">HEC Scholarships ↗</a></li>
              <li><a href="https://beef.org.pk/" target="_blank" rel="noreferrer" className="hover:text-accent">BEEF Balochistan ↗</a></li>
              <li><a href="https://navttc.gov.pk/" target="_blank" rel="noreferrer" className="hover:text-accent">NAVTTC ↗</a></li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Account</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/login" className="hover:text-accent">Log in</Link></li>
              <li><Link to="/register" className="hover:text-accent">Create account</Link></li>
              <li><Link to="/sources" className="hover:text-accent">Source verification</Link></li>
              <li><Link to="/about" className="hover:text-accent">About Raah-E-Youth Portal</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Raah-E-Youth Portal. Listings link to official portals — always verify the live opening on the source site.
        </div>
      </footer>
    </div>
  );
}
