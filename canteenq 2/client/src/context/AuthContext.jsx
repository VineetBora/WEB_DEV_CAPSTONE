import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, hasSession, setTokens } from '../api';
import { connectSocket, disconnectSocket } from '../socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(hasSession());

  // On page load, if there is a saved session, find out who it belongs to
  useEffect(() => {
    if (!hasSession()) return;
    api
      .get('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setTokens(null))
      .finally(() => setLoading(false));
  }, []);

  // The api layer fires this when the refresh token no longer works
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  // Live connection exists only while someone is logged in
  useEffect(() => {
    if (user) connectSocket();
    else disconnectSocket();
  }, [user]);

  const startSession = useCallback((data) => {
    setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(
    async (email, password) => startSession(await api.post('/auth/login', { email, password })),
    [startSession]
  );

  const register = useCallback(
    async (name, email, password) =>
      startSession(await api.post('/auth/register', { name, email, password })),
    [startSession]
  );

  const logout = useCallback(async () => {
    const stored = JSON.parse(localStorage.getItem('canteenq_tokens') || 'null');
    try {
      await api.post('/auth/logout', { refreshToken: stored?.refreshToken });
    } catch {
      /* logging out locally is enough if the server cannot be reached */
    }
    setTokens(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
