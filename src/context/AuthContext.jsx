import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  apiRequest,
  clearAccessToken,
  refreshAccessToken,
  setAccessToken,
} from '../utils/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const data = await refreshAccessToken();
        if (active && data?.user) {
          setUser(data.user);
        }
      } catch {
        if (active) {
          clearAccessToken();
          setUser(null);
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const register = useCallback(async ({ fullName, email, password, dateOfBirth }) => {
    return apiRequest('/api/auth/register', {
      method: 'POST',
      body: { fullName, email, password, dateOfBirth },
      retryOnUnauthorized: false,
    });
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
      retryOnUnauthorized: false,
    });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', {
        method: 'POST',
        retryOnUnauthorized: false,
      });
    } finally {
      clearAccessToken();
      setUser(null);
    }
  }, []);

  const refreshCurrentUser = useCallback(async () => {
    const data = await apiRequest('/api/auth/me', { method: 'GET' });
    setUser(data.user);
    return data.user;
  }, []);

  const updateUser = useCallback((nextOrUpdater) => {
    setUser((prev) =>
      typeof nextOrUpdater === 'function'
        ? nextOrUpdater(prev)
        : { ...(prev || {}), ...nextOrUpdater }
    );
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      register,
      login,
      logout,
      refreshCurrentUser,
      updateUser,
    }),
    [user, isInitializing, register, login, logout, refreshCurrentUser, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
