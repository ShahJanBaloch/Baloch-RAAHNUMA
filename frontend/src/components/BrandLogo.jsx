// src/components/BrandLogo.jsx
import React from 'react';
import { Link } from 'react-router-dom';

const SIZES = {
  sm: { box: 'h-9 w-9 rounded-lg p-0.5', name: 'text-base', sub: 'text-[9px]' },
  md: { box: 'h-11 w-11 rounded-xl p-1', name: 'text-lg', sub: 'text-[10px]' },
};

export default function BrandLogo({ to = '/', subtitle, size = 'md', onClick, className = '', onDark = true }) {
  const styles = SIZES[size] ?? SIZES.md;
  const nameColor = onDark ? 'text-accent' : 'text-primary';
  const subColor = onDark ? 'text-slate-300' : 'text-slate-500';

  return (
    <Link to={to} onClick={onClick} className={`flex items-center gap-2.5 ${className}`} aria-label="Raah-E-Youth Portal home">
      <span className={`flex shrink-0 items-center justify-center overflow-hidden bg-white ring-1 ring-black/5 ${styles.box}`}>
        <img
          src="/images/brand/raah-e-youth-portal-emblem.png"
          alt=""
          aria-hidden="true"
          className="h-full w-full object-contain"
        />
      </span>
      <span className="leading-tight">
        <span className={`block font-extrabold tracking-tight ${nameColor} ${styles.name}`}>Raah-E-Youth Portal</span>
        {subtitle ? (
          <span className={`block font-semibold uppercase tracking-[0.16em] ${subColor} ${styles.sub}`}>{subtitle}</span>
        ) : null}
      </span>
    </Link>
  );
}
