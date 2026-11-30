// src/components/StudentNavbar.jsx
import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FaBars, FaBell, FaSignOutAlt } from 'react-icons/fa';
import { useUI } from '../context/UIContext';
import { useAuth } from '../context/AuthContext';
import { studentService } from '../services/api';
import { initials } from '../utils/format';

const TITLES = [
  ['/student/explore', 'Explore opportunities'],
  ['/student/saved', 'Saved opportunities'],
  ['/student/applications', 'My applications'],
  ['/student/profile', 'My profile'],
  ['/student/skill-gap', 'Skill gap analysis'],
  ['/student/notifications', 'Notifications'],
  ['/student/settings', 'Account settings'],
  ['/student/eligibility', 'Eligibility checker'],
  ['/student/checklist', 'Application checklist'],
  ['/student/opportunity', 'Opportunity details'],
];

export default function StudentNavbar() {
  const { openSidebar } = useUI();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    const load = () => studentService.getUnreadCount().then(count => active && setUnread(count));
    load();
    window.addEventListener('raahnuma:notifications', load);
    return () => {
      active = false;
      window.removeEventListener('raahnuma:notifications', load);
    };
  }, []);

  const title = TITLES.find(([path]) => pathname.startsWith(path))?.[1] || 'Student dashboard';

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
          <p className="text-[11px] font-semibold uppercase tracking-widest text-secondary">Student portal</p>
          <h1 className="truncate text-sm font-semibold text-primary sm:text-base">{title}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Link
          to="/student/notifications"
          className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-secondary"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        >
          <FaBell />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
              {unread}
            </span>
          )}
        </Link>
        <Link to="/student/profile" className="hidden items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100 sm:flex">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
            {initials(user?.name || 'Student')}
          </span>
          <span className="max-w-[10rem] truncate text-sm font-medium text-slate-700">{user?.name}</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="hidden items-center gap-1 rounded-lg px-2 py-2 text-sm text-slate-500 hover:bg-slate-100 sm:flex"
        >
          <FaSignOutAlt aria-hidden="true" /> Log out
        </button>
      </div>
    </header>
  );
}
