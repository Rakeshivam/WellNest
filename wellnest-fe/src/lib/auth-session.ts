export interface StoredActor {
  readonly id: string;
  readonly kind: string;
  readonly fullName: string;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly staffRole?: string | null;
  readonly facilityId?: string | null;
  readonly facilityName?: string | null;
  readonly mfaVerified?: boolean;
}

export interface StoredAuthSession {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly actor: StoredActor;
}

const SESSION_KEY = 'wellnest_auth_session_v1';

export function readStoredSession(): StoredAuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredAuthSession) : null;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: StoredAuthSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    window.localStorage.removeItem(SESSION_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}
