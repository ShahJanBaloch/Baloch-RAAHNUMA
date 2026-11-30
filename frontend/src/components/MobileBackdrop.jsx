// src/components/MobileBackdrop.jsx
import React from 'react';
import { useUI } from '../context/UIContext';

export default function MobileBackdrop() {
  const { mobileSidebarOpen, closeSidebar } = useUI();
  if (!mobileSidebarOpen) return null;
  return (
    <button
      type="button"
      aria-label="Close navigation menu"
      onClick={closeSidebar}
      className="fixed inset-0 z-30 cursor-default bg-slate-900/50 backdrop-blur-[1px] md:hidden"
    />
  );
}
