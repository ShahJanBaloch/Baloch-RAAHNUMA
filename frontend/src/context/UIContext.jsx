// src/context/UIContext.jsx
import React, { createContext, useCallback, useMemo, useState } from 'react';

export const UIContext = createContext(null);

export function UIProvider({ children }) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const toggleSidebar = useCallback(() => setMobileSidebarOpen(open => !open), []);
  const closeSidebar = useCallback(() => setMobileSidebarOpen(false), []);
  const openSidebar = useCallback(() => setMobileSidebarOpen(true), []);

  const value = useMemo(
    () => ({ mobileSidebarOpen, toggleSidebar, closeSidebar, openSidebar }),
    [mobileSidebarOpen, toggleSidebar, closeSidebar, openSidebar],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  const context = React.useContext(UIContext);
  if (!context) throw new Error('useUI must be used inside <UIProvider>.');
  return context;
}
