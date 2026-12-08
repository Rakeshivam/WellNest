import type { VerificationState } from '@wellnest/validation';

export interface CachedCarePlanSnapshot {
  readonly episodeId: string;
  readonly planVersionId: string;
  readonly versionNumber: number;
  readonly verificationState: VerificationState;
  readonly reasonForVisitApproved: string;
  readonly emergencyPhone: string;
  readonly cachedAtIso: string;
  readonly expiresAtIso: string;
}

export interface KeyValueEncryptedBackend {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys(): Promise<readonly string[]>;
}

const CACHE_KEY_PREFIX = 'wellnest:plan_cache:';
const DEFAULT_CACHE_TTL_MS = 72 * 60 * 60 * 1000;

/**
 * Stores only minimum clinician-confirmed plan metadata needed for low-connectivity
 * home access. Rejects unverified plans and wipes immediately on expiry/revocation.
 */
export class EncryptedPlanCache {
  constructor(private readonly store: KeyValueEncryptedBackend) {}

  async saveConfirmedPlan(
    snapshot: Omit<CachedCarePlanSnapshot, 'cachedAtIso' | 'expiresAtIso'>,
    now: Date = new Date(),
  ): Promise<void> {
    if (snapshot.verificationState !== 'CLINICIAN_CONFIRMED') {
      throw new Error('Only CLINICIAN_CONFIRMED plans may be cached for offline viewing.');
    }

    const record: CachedCarePlanSnapshot = {
      ...snapshot,
      cachedAtIso: now.toISOString(),
      expiresAtIso: new Date(now.getTime() + DEFAULT_CACHE_TTL_MS).toISOString(),
    };

    await this.store.setItem(`${CACHE_KEY_PREFIX}${snapshot.episodeId}`, JSON.stringify(record));
  }

  async getConfirmedPlan(
    episodeId: string,
    now: Date = new Date(),
  ): Promise<CachedCarePlanSnapshot | null> {
    const key = `${CACHE_KEY_PREFIX}${episodeId}`;
    const raw = await this.store.getItem(key);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as CachedCarePlanSnapshot;
    if (
      parsed.verificationState !== 'CLINICIAN_CONFIRMED' ||
      new Date(parsed.expiresAtIso).getTime() <= now.getTime()
    ) {
      await this.store.removeItem(key);
      return null;
    }

    return parsed;
  }

  async wipeEpisodeCache(episodeId: string): Promise<void> {
    await this.store.removeItem(`${CACHE_KEY_PREFIX}${episodeId}`);
  }

  async wipeAllClinicalData(): Promise<void> {
    const keys = await this.store.getAllKeys();
    await Promise.all(
      keys.filter((k) => k.startsWith(CACHE_KEY_PREFIX)).map((k) => this.store.removeItem(k)),
    );
  }
}
