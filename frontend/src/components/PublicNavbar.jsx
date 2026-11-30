// src/components/PublicNavbar.jsx
import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { FaBars, FaTimes } from 'react-icons/fa';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/opportunities', label: 'Opportunities' },
  { to: '/sources', label: 'Verified Portals' },
  { to: '/about', label: 'About' },
];

export default function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  const navClass = ({ isActive }) =>
    `rounded-md px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-white/15 text-accent' : 'text-slate-100 hover:bg-white/10 hover:text-white'
    }`;

  const dashboardPath = user?.role === 'admin' ? '/admin' : '/student';

  const handleLogout = () => {
    logout();
    setOpen(false);
    navigate('/');
  };

  return (
    <nav className="sticky top-0 z-30 bg-primary text-white shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <BrandLogo onClick={() => setOpen(false)} />

        <button
          type="button"
          onClick={() => setOpen(value => !value)}
          aria-expanded={open}
          aria-label="Toggle navigation"
          className="rounded-lg p-2 text-slate-100 hover:bg-white/10 md:hidden"
        >
          {open ? <FaTimes /> : <FaBars />}
        </button>

        <div className={`${open ? 'flex' : 'hidden'} absolute left-0 right-0 top-full flex-col gap-1 border-t border-white/10 bg-primary px-4 py-3 md:static md:flex md:w-auto md:flex-row md:items-center md:gap-1 md:border-0 md:p-0`}>
          {LINKS.map(link => (
            <NavLink key={link.to} to={link.to} end={link.end} className={navClass} onClick={() => setOpen(false)}>
              {link.label}
            </NavLink>
          ))}

          {user ? (
            <>
              <NavLink to={dashboardPath} className={navClass} onClick={() => setOpen(false)}>
                Dashboard
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-md px-3 py-2 text-left text-sm font-medium text-slate-100 hover:bg-white/10 hover:text-white"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navClass} onClick={() => setOpen(false)}>
                Login
              </NavLink>
              <NavLink
                to="/register"
                onClick={() => setOpen(false)}
                className="mt-1 rounded-md bg-accent px-4 py-2 text-center text-sm font-bold text-primary transition hover:bg-white md:ml-2 md:mt-0"
              >
                Get started
              </NavLink>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
