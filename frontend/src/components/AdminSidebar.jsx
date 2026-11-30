// src/components/AdminSidebar.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaTachometerAlt,
  FaFolderOpen,
  FaPlusCircle,
  FaUserShield,
  FaChartBar,
  FaTimes,
  FaCheckCircle,
  FaPoll,
  FaUsers,
  FaClipboardCheck,
  FaSignOutAlt,
} from 'react-icons/fa';
import SidebarLink from './SidebarLink';
import BrandLogo from './BrandLogo';
import { useUI } from '../context/UIContext';
import { useAuth } from '../context/AuthContext';
import { initials } from '../utils/format';

const NAV = [
  { to: '/admin', end: true, icon: <FaTachometerAlt />, label: 'Dashboard' },
  { to: '/admin/opportunities', icon: <FaFolderOpen />, label: 'Manage Opportunities' },
  { to: '/admin/opportunities/add', icon: <FaPlusCircle />, label: 'Add Opportunity' },
  { to: '/admin/rules', icon: <FaUserShield />, label: 'Eligibility Rules' },
  { to: '/admin/verify-sources', icon: <FaCheckCircle />, label: 'Verify Sources' },
  { to: '/admin/analytics', icon: <FaChartBar />, label: 'Analytics' },
  { to: '/admin/progress', icon: <FaClipboardCheck />, label: 'Progress Review' },
  { to: '/admin/students', icon: <FaUsers />, label: 'Student Management' },
  { to: '/admin/feedback', icon: <FaPoll />, label: 'Feedback' },
];

export default function AdminSidebar() {
  const { mobileSidebarOpen, closeSidebar } = useUI();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    closeSidebar();
    logout();
    navigate('/login');
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-72 transform flex-col bg-primary text-white transition-transform duration-200 md:sticky md:top-0 md:h-screen md:w-64 md:translate-x-0 ${
        mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
      aria-label="Admin navigation"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <div>
          <BrandLogo to="/admin" size="sm" subtitle="Admin console" onClick={closeSidebar} />
        </div>
        <button
          type="button"
          className="rounded p-2 text-slate-200 hover:bg-white/10 md:hidden"
          onClick={closeSidebar}
          aria-label="Close navigation"
        >
          <FaTimes />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto py-3">
        {NAV.map(item => (
          <SidebarLink
            key={item.to}
            to={item.to}
            end={item.end}
            icon={item.icon}
            label={item.label}
            onNavigate={closeSidebar}
          />
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-lg bg-white/5 p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-bold text-primary">
            {initials(user?.name || 'Admin')}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user?.name || 'Admin'}</p>
            <p className="truncate text-xs text-slate-300">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white"
        >
          <FaSignOutAlt aria-hidden="true" /> Log out
        </button>
      </div>
    </aside>
  );
}
