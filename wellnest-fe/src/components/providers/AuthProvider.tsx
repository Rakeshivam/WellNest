'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { wellnestApi } from '@/lib/api-client';
import {
  readStoredSession,
  writeStoredSession,
  type StoredAuthSession,
} from '@/lib/auth-session';

interface AuthContextValue {
  readonly session: StoredAuthSession | null;
  readonly isReady: boolean;
  readonly setSession: (next: StoredAuthSession | null) => void;
  readonly logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<StoredAuthSession | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    setSessionState(readStoredSession());
    setIsReady(true);
  }, []);

  const setSession = useCallback((next: StoredAuthSession | null) => {
    writeStoredSession(next);
    setSessionState(next);
  }, []);

  const logout = useCallback(async () => {
    if (readStoredSession()?.accessToken) {
      await wellnestApi.POST('/v1/auth/logout').catch(() => undefined);
    }
    writeStoredSession(null);
    setSessionState(null);
  }, []);

  const value = useMemo(
    () => ({
      session,
      isReady,
      setSession,
      logout,
    }),
    [session, isReady, setSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
