// src/layouts/StudentLayout.jsx
import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import StudentSidebar from '../components/StudentSidebar';
import StudentNavbar from '../components/StudentNavbar';
import MobileBackdrop from '../components/MobileBackdrop';
import { useUI } from '../context/UIContext';

export default function StudentLayout() {
  const { mobileSidebarOpen, closeSidebar } = useUI();
  const { pathname } = useLocation();

  useEffect(() => {
    closeSidebar();
  }, [pathname, closeSidebar]);

  useEffect(() => {
    if (!mobileSidebarOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileSidebarOpen]);

  return (
    <div className="flex min-h-screen bg-background text-text">
      <StudentSidebar />
      <MobileBackdrop />
      <div className="flex min-w-0 flex-1 flex-col">
        <StudentNavbar />
        <main className="flex-1 px-4 py-6 md:px-6">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
