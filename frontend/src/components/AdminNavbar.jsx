// src/components/AdminNavbar.jsx
import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FaBars, FaSignOutAlt } from 'react-icons/fa';
import { useUI } from '../context/UIContext';
import { useAuth } from '../context/AuthContext';
import { initials } from '../utils/format';

const TITLES = [
  ['/admin/opportunities/add', 'Add opportunity'],
  ['/admin/opportunities/edit', 'Edit opportunity'],
  ['/admin/opportunities', 'Manage opportunities'],
  ['/admin/rules', 'Eligibility rules'],
  ['/admin/verify-sources', 'Verify sources'],
  ['/admin/analytics', 'Platform analytics'],
  ['/admin/students', 'Student management'],
];

export default function AdminNavbar() {
  const { openSidebar } = useUI();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const title = TITLES.find(([path]) => pathname.startsWith(path))?.[1] || 'Admin dashboard';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={openSidebar}
          aria-label="Open navigation"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        >
          <FaBars />
        </button>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-secondary">Admin console</p>
          <h1 className="truncate text-sm font-semibold text-primary sm:text-base">{title}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Link to="/admin/students" className="hidden items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100 sm:flex">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
            {initials(user?.name || 'Admin')}
          </span>
          <span className="max-w-[10rem] truncate text-sm font-medium text-slate-700">{user?.name}</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm text-slate-500 hover:bg-slate-100"
        >
          <FaSignOutAlt aria-hidden="true" /> <span className="hidden sm:inline">Log out</span>
        </button>
      </div>
    </header>
  );
}
