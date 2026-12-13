import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/endpoints';
import { setAccessToken } from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const bootstrapSession = useCallback(async () => {
    try {
      const res = await authApi.refresh();
      if (res?.data?.accessToken) {
        setAccessToken(res.data.accessToken);
        setUser(res.data.user);
        setSessionExpired(false);
      }
    } catch {
      setAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrapSession();
    const onExpired = () => {
      setAccessToken(null);
      setUser(null);
      setSessionExpired(true);
    };
    window.addEventListener('rms:auth-expired', onExpired);
    return () => window.removeEventListener('rms:auth-expired', onExpired);
  }, [bootstrapSession]);

  const login = useCallback(async (identifier, password, rememberMe = true) => {
    const res = await authApi.login({ identifier, password, rememberMe });
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    setSessionExpired(false);
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setAccessToken(null);
      setUser(null);
      setSessionExpired(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const res = await authApi.me();
    setUser(res.data);
    return res.data;
  }, []);

  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);

  const permissionsSet = useMemo(() => new Set(user?.permissions || []), [user]);

  const hasPermission = useCallback(
    (permission) => {
      if (!permission) return true;
      if (Array.isArray(permission)) {
        return permission.every((p) => permissionsSet.has(p));
      }
      return permissionsSet.has(permission);
    },
    [permissionsSet]
  );

  const hasAnyPermission = useCallback(
    (permissions = []) => {
      if (!permissions.length) return true;
      return permissions.some((p) => permissionsSet.has(p));
    },
    [permissionsSet]
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      sessionExpired,
      clearSessionExpired,
      isAuthenticated: Boolean(user),
      defaultRoute: user?.defaultRoute || '/dashboard',
      login,
      logout,
      refreshProfile,
      hasPermission,
      hasAnyPermission,
    }),
    [
      user,
      loading,
      sessionExpired,
      clearSessionExpired,
      login,
      logout,
      refreshProfile,
      hasPermission,
      hasAnyPermission,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
