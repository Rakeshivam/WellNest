import type { KeyValueEncryptedBackend } from './encryptedPlanCache';

export interface MobilePrivacyPreferences {
  readonly privateNotifications: boolean;
  readonly biometricLockEnabled: boolean;
  readonly screenCaptureBlocked: boolean;
  readonly preferredLanguage: 'en' | 'hi';
}

export interface HealthReadingEntry {
  readonly id: string;
  readonly dateKey: string;
  readonly bloodPressure: string;
  readonly temperatureCelsius: string;
  readonly painScore: number;
  readonly sleepHours: number;
  readonly waterGlasses: number;
  readonly mood: string;
  readonly recordedAtIso: string;
}

export interface RecoveryJournalEntry {
  readonly id: string;
  readonly dateLabel: string;
  readonly dayNumberLabel: string;
  readonly title: string;
  readonly note: string;
  readonly photoUri?: string | null;
  readonly createdAtIso: string;
}

export interface CompanionChecklistState {
  readonly milestoneFollowUpDone: boolean;
  readonly surgeryRideDone: boolean;
  readonly surgeryDocumentsDone: boolean;
  readonly surgeryInstructionsDone: boolean;
}

export const DEFAULT_PRIVACY_PREFERENCES: MobilePrivacyPreferences = {
  privateNotifications: true,
  biometricLockEnabled: false,
  screenCaptureBlocked: true,
  preferredLanguage: 'en',
};

export const DEFAULT_CHECKLIST_STATE: CompanionChecklistState = {
  milestoneFollowUpDone: false,
  surgeryRideDone: false,
  surgeryDocumentsDone: false,
  surgeryInstructionsDone: false,
};

const COMPANION_PREFIX = 'wellnest:companion:';
const PREFS_KEY = `${COMPANION_PREFIX}prefs`;
const HEALTH_KEY = `${COMPANION_PREFIX}health_readings`;
const JOURNAL_KEY = `${COMPANION_PREFIX}journal_entries`;
const CHECKLIST_KEY = `${COMPANION_PREFIX}checklists`;

/**
 * Hardware-encrypted companion vault for patient self-entered tracker readings,
 * private journal reflections, checklist toggles, and device privacy settings.
 * Automatically wiped on sign-out alongside clinical episode cache.
 */
export class EncryptedCompanionStore {
  constructor(private readonly store: KeyValueEncryptedBackend) {}

  async getPrivacyPreferences(): Promise<MobilePrivacyPreferences> {
    const raw = await this.store.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PRIVACY_PREFERENCES;
    try {
      return { ...DEFAULT_PRIVACY_PREFERENCES, ...(JSON.parse(raw) as Partial<MobilePrivacyPreferences>) };
    } catch {
      return DEFAULT_PRIVACY_PREFERENCES;
    }
  }

  async savePrivacyPreferences(
    patch: Partial<MobilePrivacyPreferences>,
  ): Promise<MobilePrivacyPreferences> {
    const current = await this.getPrivacyPreferences();
    const updated: MobilePrivacyPreferences = { ...current, ...patch };
    await this.store.setItem(PREFS_KEY, JSON.stringify(updated));
    return updated;
  }

  async getHealthReadings(): Promise<HealthReadingEntry[]> {
    const raw = await this.store.getItem(HEALTH_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as HealthReadingEntry[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async addHealthReading(
    input: Omit<HealthReadingEntry, 'id' | 'recordedAtIso'>,
  ): Promise<HealthReadingEntry[]> {
    const current = await this.getHealthReadings();
    const entry: HealthReadingEntry = {
      ...input,
      id: `hr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      recordedAtIso: new Date().toISOString(),
    };
    const next = [entry, ...current].slice(0, 60);
    await this.store.setItem(HEALTH_KEY, JSON.stringify(next));
    return next;
  }

  async getJournalEntries(): Promise<RecoveryJournalEntry[]> {
    const raw = await this.store.getItem(JOURNAL_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as RecoveryJournalEntry[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async addJournalEntry(
    input: Omit<RecoveryJournalEntry, 'id' | 'createdAtIso'>,
  ): Promise<RecoveryJournalEntry[]> {
    const current = await this.getJournalEntries();
    const entry: RecoveryJournalEntry = {
      ...input,
      id: `jr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAtIso: new Date().toISOString(),
    };
    const next = [entry, ...current].slice(0, 100);
    await this.store.setItem(JOURNAL_KEY, JSON.stringify(next));
    return next;
  }

  async getChecklistState(): Promise<CompanionChecklistState> {
    const raw = await this.store.getItem(CHECKLIST_KEY);
    if (!raw) return DEFAULT_CHECKLIST_STATE;
    try {
      return { ...DEFAULT_CHECKLIST_STATE, ...(JSON.parse(raw) as Partial<CompanionChecklistState>) };
    } catch {
      return DEFAULT_CHECKLIST_STATE;
    }
  }

  async updateChecklistState(
    patch: Partial<CompanionChecklistState>,
  ): Promise<CompanionChecklistState> {
    const current = await this.getChecklistState();
    const next = { ...current, ...patch };
    await this.store.setItem(CHECKLIST_KEY, JSON.stringify(next));
    return next;
  }

  async wipeAll(): Promise<void> {
    const keys = await this.store.getAllKeys();
    await Promise.all(
      keys.filter((k) => k.startsWith(COMPANION_PREFIX)).map((k) => this.store.removeItem(k)),
    );
  }
}
