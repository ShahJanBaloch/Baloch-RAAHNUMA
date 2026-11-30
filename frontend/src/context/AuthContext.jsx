// src/context/AuthContext.jsx
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiClient, authService } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authService.getCurrentUser());

  useEffect(() => {
    apiClient.__sessionExpired = () => {
      authService.clearSession();
      setUser(null);
    };
    return () => {
      delete apiClient.__sessionExpired;
    };
  }, []);

  const login = useCallback(async credentials => {
    const result = await authService.login(credentials);
    setUser(result.user);
    return result;
  }, []);

  const register = useCallback(async payload => {
    const result = await authService.register(payload);
    setUser(result.user);
    return result;
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
  }, []);

  const refreshUser = useCallback(() => {
    setUser(authService.getCurrentUser());
  }, []);

  const value = useMemo(
    () => ({ user, login, register, logout, refreshUser, isAuthenticated: Boolean(user) }),
    [user, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}
