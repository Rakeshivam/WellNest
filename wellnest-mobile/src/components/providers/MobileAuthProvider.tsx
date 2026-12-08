import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { mobileApi } from '@/lib/api';
import { cancelAllWellnestReminders } from '@/services/notifications/localReminderScheduler';
import { secureTokenStore } from '@/services/storage/secureTokenStore';

export interface MobileActor {
  readonly id: string;
  readonly kind: string;
  readonly fullName: string;
}

interface MobileAuthContextValue {
  readonly actor: MobileActor | null;
  readonly isReady: boolean;
  readonly signIn: (params: {
    accessToken: string;
    refreshToken: string;
    actor: MobileActor;
  }) => Promise<void>;
  readonly signOut: () => Promise<void>;
}

const MobileAuthContext = createContext<MobileAuthContextValue | null>(null);

export function MobileAuthProvider({ children }: { children: ReactNode }) {
  const [actor, setActor] = useState<MobileActor | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const token = await secureTokenStore.getAccessToken();
        if (token) {
          const { data } = await mobileApi.GET('/v1/auth/me');
          if (data) {
            setActor({ id: data.id, kind: data.kind, fullName: data.fullName });
          } else {
            await secureTokenStore.clearTokens();
          }
        }
      } finally {
        setIsReady(true);
      }
    })();
  }, []);

  const signIn = useCallback(
    async (params: { accessToken: string; refreshToken: string; actor: MobileActor }) => {
      await secureTokenStore.setTokens({
        accessToken: params.accessToken,
        refreshToken: params.refreshToken,
      });
      setActor(params.actor);
    },
    [],
  );

  const signOut = useCallback(async () => {
    await mobileApi.POST('/v1/auth/logout').catch(() => undefined);
    await secureTokenStore.clearTokens();
    await cancelAllWellnestReminders();
    setActor(null);
  }, []);

  const value = useMemo(
    () => ({ actor, isReady, signIn, signOut }),
    [actor, isReady, signIn, signOut],
  );

  return <MobileAuthContext.Provider value={value}>{children}</MobileAuthContext.Provider>;
}

export function useMobileAuth() {
  const ctx = useContext(MobileAuthContext);
  if (!ctx) {
    throw new Error('useMobileAuth must be used inside MobileAuthProvider.');
  }
  return ctx;
}
