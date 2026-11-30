// src/components/StudentSidebar.jsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaTachometerAlt,
  FaSearch,
  FaBookmark,
  FaClipboardList,
  FaUser,
  FaChartBar,
  FaBell,
  FaCog,
  FaCommentDots,
  FaStar,
  FaFolderOpen,
  FaTimes,
  FaSignOutAlt,
} from 'react-icons/fa';
import SidebarLink from './SidebarLink';
import BrandLogo from './BrandLogo';
import { useUI } from '../context/UIContext';
import { useAuth } from '../context/AuthContext';
import { studentService } from '../services/api';
import { initials } from '../utils/format';

const NAV = [
  { to: '/student', end: true, icon: <FaTachometerAlt />, label: 'Dashboard' },
  { to: '/student/recommended', icon: <FaStar />, label: 'Recommended for Me' },
  { to: '/student/explore', icon: <FaSearch />, label: 'Explore All Opportunities' },
  { to: '/student/saved', icon: <FaBookmark />, label: 'Saved Opportunities' },
  { to: '/student/documents', icon: <FaFolderOpen />, label: 'My Documents' },
  { to: '/student/applications', icon: <FaClipboardList />, label: 'My Application Progress' },
  { to: '/student/profile', icon: <FaUser />, label: 'My Profile' },
  { to: '/student/notifications', icon: <FaBell />, label: 'Notifications', badgeKey: 'notifications' },
  { to: '/student/skill-gap', icon: <FaChartBar />, label: 'Skill Gap' },
  { to: '/student/settings', icon: <FaCog />, label: 'Settings' },
  { to: '/student/feedback', icon: <FaCommentDots />, label: 'Feedback' },
];

export default function StudentSidebar() {
  const { mobileSidebarOpen, closeSidebar } = useUI();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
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
      aria-label="Student navigation"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <div>
          <BrandLogo to="/student" size="sm" subtitle="Student portal" onClick={closeSidebar} />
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
            badge={item.badgeKey === 'notifications' ? unread : 0}
            onNavigate={closeSidebar}
          />
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-lg bg-white/5 p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-bold text-primary">
            {initials(user?.name || 'Student')}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user?.name || 'Student'}</p>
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
