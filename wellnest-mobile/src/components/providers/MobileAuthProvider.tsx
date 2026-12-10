import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { mobileApi } from '@/lib/api';
import { cancelAllWellnestReminders } from '@/services/notifications/localReminderScheduler';
import {
  deactivateDevicePushToken,
  registerDevicePushToken,
} from '@/services/notifications/privacyPushHandler';
import {
  applyScreenCapturePrivacy,
  promptBiometricUnlock,
} from '@/services/security/deviceSecurity';
import {
  DEFAULT_PRIVACY_PREFERENCES,
  type MobilePrivacyPreferences,
} from '@/services/storage/companionStore';
import { expoCompanionStore, expoEncryptedPlanCache } from '@/services/storage/expoStores';
import { secureTokenStore } from '@/services/storage/secureTokenStore';

export interface MobileActor {
  readonly id: string;
  readonly kind: string;
  readonly fullName: string;
}

interface MobileAuthContextValue {
  readonly actor: MobileActor | null;
  readonly isReady: boolean;
  readonly isLocked: boolean;
  readonly selectedEpisodeId: string | null;
  readonly privacyPrefs: MobilePrivacyPreferences;
  readonly setSelectedEpisodeId: (episodeId: string | null) => void;
  readonly updatePrivacyPrefs: (
    patch: Partial<MobilePrivacyPreferences>,
  ) => Promise<MobilePrivacyPreferences>;
  readonly unlockWithBiometrics: () => Promise<boolean>;
  readonly signIn: (params: {
    accessToken: string;
    refreshToken: string;
    actor: MobileActor;
  }) => Promise<void>;
  readonly signOut: () => Promise<void>;
}

const MobileAuthContext = createContext<MobileAuthContextValue | null>(null);

async function tryHydrateActor(): Promise<MobileActor | null> {
  const token = await secureTokenStore.getAccessToken();
  if (!token) return null;

  const { data } = await mobileApi.GET('/v1/auth/me');
  if (data) {
    return { id: data.id, kind: data.kind, fullName: data.fullName };
  }

  const refreshToken = await secureTokenStore.getRefreshToken();
  if (!refreshToken) {
    await secureTokenStore.clearTokens();
    return null;
  }

  const refreshed = await mobileApi.POST('/v1/auth/refresh', {
    body: { refreshToken },
  });
  if (!refreshed.data) {
    await secureTokenStore.clearTokens();
    return null;
  }

  await secureTokenStore.setTokens({
    accessToken: refreshed.data.accessToken,
    refreshToken: refreshed.data.refreshToken,
  });

  const meRetry = await mobileApi.GET('/v1/auth/me');
  if (!meRetry.data) {
    await secureTokenStore.clearTokens();
    return null;
  }

  return { id: meRetry.data.id, kind: meRetry.data.kind, fullName: meRetry.data.fullName };
}

export function MobileAuthProvider({ children }: { children: ReactNode }) {
  const [actor, setActor] = useState<MobileActor | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string | null>(null);
  const [privacyPrefs, setPrivacyPrefs] = useState<MobilePrivacyPreferences>(
    DEFAULT_PRIVACY_PREFERENCES,
  );
  const appStateRef = useRef<string>(AppState.currentState ?? 'active');
  const pushTokenRef = useRef<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [loadedPrefs, hydratedActor] = await Promise.all([
          expoCompanionStore.getPrivacyPreferences(),
          tryHydrateActor(),
        ]);
        setPrivacyPrefs(loadedPrefs);
        setActor(hydratedActor);
        if (hydratedActor) {
          if (loadedPrefs.biometricLockEnabled) {
            setIsLocked(true);
          }
          void registerDevicePushToken().then((token) => {
            if (token) {
              pushTokenRef.current = token;
            }
          });
        }
      } finally {
        setIsReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    void applyScreenCapturePrivacy(Boolean(actor && privacyPrefs.screenCaptureBlocked));
  }, [actor, privacyPrefs.screenCaptureBlocked]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;
      if (
        actor &&
        privacyPrefs.biometricLockEnabled &&
        prev === 'active' &&
        (nextState === 'background' || nextState === 'inactive')
      ) {
        setIsLocked(true);
      }
    });
    return () => sub.remove();
  }, [actor, privacyPrefs.biometricLockEnabled]);

  const updatePrivacyPrefs = useCallback(async (patch: Partial<MobilePrivacyPreferences>) => {
    const next = await expoCompanionStore.savePrivacyPreferences(patch);
    setPrivacyPrefs(next);
    if (patch.biometricLockEnabled === false) {
      setIsLocked(false);
    }
    return next;
  }, []);

  const unlockWithBiometrics = useCallback(async (): Promise<boolean> => {
    const res = await promptBiometricUnlock();
    if (res.success) {
      setIsLocked(false);
      return true;
    }
    return false;
  }, []);

  const signIn = useCallback(
    async (params: { accessToken: string; refreshToken: string; actor: MobileActor }) => {
      await secureTokenStore.setTokens({
        accessToken: params.accessToken,
        refreshToken: params.refreshToken,
      });
      setActor(params.actor);
      setIsLocked(false);
      void registerDevicePushToken().then((token) => {
        if (token) {
          pushTokenRef.current = token;
        }
      });
    },
    [],
  );

  const signOut = useCallback(async () => {
    const activePushToken = pushTokenRef.current;
    pushTokenRef.current = null;
    await Promise.all([
      deactivateDevicePushToken(activePushToken),
      mobileApi.POST('/v1/auth/logout').catch(() => undefined),
    ]);
    await Promise.all([
      secureTokenStore.clearTokens(),
      cancelAllWellnestReminders(),
      expoEncryptedPlanCache.wipeAllClinicalData(),
      expoCompanionStore.wipeAll(),
    ]);
    setSelectedEpisodeId(null);
    setIsLocked(false);
    setActor(null);
  }, []);

  const value = useMemo(
    () => ({
      actor,
      isReady,
      isLocked,
      selectedEpisodeId,
      privacyPrefs,
      setSelectedEpisodeId,
      updatePrivacyPrefs,
      unlockWithBiometrics,
      signIn,
      signOut,
    }),
    [
      actor,
      isReady,
      isLocked,
      selectedEpisodeId,
      privacyPrefs,
      updatePrivacyPrefs,
      unlockWithBiometrics,
      signIn,
      signOut,
    ],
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
