import { describe, expect, it } from 'vitest';
import { EncryptedPlanCache, type KeyValueEncryptedBackend } from '../encryptedPlanCache';

function createMemoryStore(): KeyValueEncryptedBackend {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => {
      map.set(k, v);
    },
    removeItem: async (k) => {
      map.delete(k);
    },
    getAllKeys: async () => Array.from(map.keys()),
  };
}

describe('EncryptedPlanCache', () => {
  it('blocks caching unverified drafts offline', async () => {
    const cache = new EncryptedPlanCache(createMemoryStore());

    await expect(
      cache.saveConfirmedPlan({
        episodeId: 'ep-1',
        planVersionId: 'pv-1',
        versionNumber: 1,
        verificationState: 'STAFF_REVIEWED',
        reasonForVisitApproved: 'Draft text',
        emergencyPhone: '108',
      }),
    ).rejects.toThrow('CLINICIAN_CONFIRMED');
  });

  it('expires stale cached plans and wipes all data on revocation', async () => {
    const cache = new EncryptedPlanCache(createMemoryStore());
    const t0 = new Date('2026-12-08T00:00:00Z');

    await cache.saveConfirmedPlan(
      {
        episodeId: 'ep-1',
        planVersionId: 'pv-1',
        versionNumber: 1,
        verificationState: 'CLINICIAN_CONFIRMED',
        reasonForVisitApproved: 'Confirmed post-op care',
        emergencyPhone: '108',
      },
      t0,
    );

    expect(await cache.getConfirmedPlan('ep-1', new Date('2026-12-09T00:00:00Z'))).not.toBeNull();
    expect(await cache.getConfirmedPlan('ep-1', new Date('2026-12-12T00:00:00Z'))).toBeNull();

    await cache.saveConfirmedPlan(
      {
        episodeId: 'ep-2',
        planVersionId: 'pv-2',
        versionNumber: 1,
        verificationState: 'CLINICIAN_CONFIRMED',
        reasonForVisitApproved: 'Confirmed plan 2',
        emergencyPhone: '108',
      },
      t0,
    );
    await cache.wipeAllClinicalData();
    expect(await cache.getConfirmedPlan('ep-2', t0)).toBeNull();
  });
});
