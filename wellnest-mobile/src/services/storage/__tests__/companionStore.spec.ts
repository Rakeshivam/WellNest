import { describe, expect, it } from 'vitest';
import type { KeyValueEncryptedBackend } from '../encryptedPlanCache';
import { EncryptedCompanionStore } from '../companionStore';
import { encodeSecureStoreKey } from '../secureKeyCodec';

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

describe('EncryptedCompanionStore & SecureStore key safety', () => {
  it('sanitizes SecureStore keys to Android/iOS allowed characters', () => {
    expect(encodeSecureStoreKey('wellnest:plan_cache:ep-123')).toBe('wn_wellnest_plan_cache_ep-123');
    expect(encodeSecureStoreKey('wellnest:companion:prefs')).toMatch(/^[A-Za-z0-9._-]+$/);
  });

  it('persists readings, journal entries, privacy prefs, and wipes all clinical companion data on sign-out', async () => {
    const store = new EncryptedCompanionStore(createMemoryStore());

    await store.savePrivacyPreferences({ biometricLockEnabled: true, preferredLanguage: 'hi' });
    const prefs = await store.getPrivacyPreferences();
    expect(prefs.biometricLockEnabled).toBe(true);
    expect(prefs.preferredLanguage).toBe('hi');

    await store.addHealthReading({
      dateKey: '2026-12-09',
      bloodPressure: '118/76 mmHg',
      temperatureCelsius: '36.8',
      painScore: 3,
      sleepHours: 7.5,
      waterGlasses: 6,
      mood: 'Calm',
    });
    expect(await store.getHealthReadings()).toHaveLength(1);

    await store.addJournalEntry({
      dateLabel: '12 JUNE',
      dayNumberLabel: 'DAY 08',
      title: 'A walk in the garden',
      note: 'Morning felt steadier today.',
    });
    expect(await store.getJournalEntries()).toHaveLength(1);

    await store.wipeAll();
    expect(await store.getHealthReadings()).toEqual([]);
    expect(await store.getJournalEntries()).toEqual([]);
  });
});
