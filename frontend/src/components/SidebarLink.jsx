// src/components/SidebarLink.jsx
import React from 'react';
import { NavLink } from 'react-router-dom';

export default function SidebarLink({ to, icon, label, end = false, onNavigate, badge }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        `mx-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
          isActive ? 'bg-secondary text-white shadow-sm' : 'text-slate-200 hover:bg-white/10 hover:text-white'
        }`
      }
    >
      {icon && <span className="w-4 shrink-0 text-center" aria-hidden="true">{icon}</span>}
      <span className="flex-1">{label}</span>
      {badge > 0 && (
        <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-primary">{badge}</span>
      )}
    </NavLink>
  );
}
