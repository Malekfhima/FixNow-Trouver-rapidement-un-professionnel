import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken } from './api';
import { clearStoredToken, getStoredToken, storeToken } from './storage';
import { connectSocket, disconnectSocket } from './socket';
import type { User } from './types';

type MeResponse = { user: User; professionalStatus?: string | null };

type RegisterPayload = {
  name: string;
  email: string;
  password: string;
  role: 'client' | 'pro';
  phone?: string;
  city?: string;
};

type AuthContextValue = {
  user: User | null;
  professionalStatus: string | null;
  loading: boolean;
  signingIn: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (user: User | null) => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [professionalStatus, setProfessionalStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  const applyMe = useCallback((me: MeResponse) => {
    setUserState(me.user);
    setProfessionalStatus(me.professionalStatus ?? null);
  }, []);

  const logout = useCallback(async () => {
    await clearStoredToken();
    setAuthToken(null);
    disconnectSocket();
    setUserState(null);
    setProfessionalStatus(null);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await api.get<MeResponse>('/auth/me');
      applyMe(me);
    } catch {
      await logout();
    }
  }, [applyMe, logout]);

  useEffect(() => {
    (async () => {
      try {
        const token = await getStoredToken();
        if (!token) return;
        setAuthToken(token);
        const me = await api.get<MeResponse>('/auth/me');
        applyMe(me);
        connectSocket(token);
      } catch {
        await logout();
      } finally {
        setLoading(false);
      }
    })();
  }, [applyMe, logout]);

  const finishAuth = useCallback(
    async (result: { token: string; user: User }) => {
      await storeToken(result.token);
      setAuthToken(result.token);
      connectSocket(result.token);
      setUserState(result.user);
      setProfessionalStatus(result.user.role === 'pro' ? 'pending' : null);
    },
    [],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      setSigningIn(true);
      try {
        const result = await api.post<{ token: string; user: User }>('/auth/login', {
          email: email.trim(),
          password,
        });
        await finishAuth(result);
        await refresh();
      } finally {
        setSigningIn(false);
      }
    },
    [finishAuth, refresh],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      setSigningIn(true);
      try {
        const result = await api.post<{ token: string; user: User }>('/auth/register', {
          ...payload,
          email: payload.email.trim(),
        });
        await finishAuth(result);
      } finally {
        setSigningIn(false);
      }
    },
    [finishAuth],
  );

  const setUser = useCallback((next: User | null) => setUserState(next), []);

  const value = useMemo(
    () => ({
      user,
      professionalStatus,
      loading,
      signingIn,
      login,
      register,
      logout,
      refresh,
      setUser,
    }),
    [user, professionalStatus, loading, signingIn, login, register, logout, refresh, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans <AuthProvider>.');
  return context;
}
