import { describe, expect, it } from 'vitest';
import {
  getDayPartInfo,
  getMealTimingLabel,
  getVerificationBadgeLabel,
  MOBILE_CATALOG,
} from '../i18nCatalog';

const DEVANAGARI_RE = /[\u0900-\u097F]/;

function collectStrings(obj: unknown, path = ''): Array<{ path: string; value: string }> {
  if (typeof obj === 'string') return [{ path, value: obj }];
  if (obj && typeof obj === 'object') {
    return Object.entries(obj).flatMap(([k, v]) =>
      collectStrings(v, path ? `${path}.${k}` : k),
    );
  }
  return [];
}

describe('Mobile i18n language separation and clinical helpers', () => {
  it('keeps English catalog 100% pure English with zero mixed Hindi text', () => {
    const allowedHindiSwitchLabels = new Set([
      'common.toggleToLangText',
      'secondary.languageHindi',
    ]);
    const strings = collectStrings(MOBILE_CATALOG.en);
    const violations = strings.filter(
      (entry) => !allowedHindiSwitchLabels.has(entry.path) && DEVANAGARI_RE.test(entry.value),
    );
    expect(violations).toEqual([]);
  });

  it('translates Hindi catalog cleanly and maps day parts and meals without mixing', () => {
    expect(MOBILE_CATALOG.hi.tabs.home).toBe('होम');
    expect(getDayPartInfo('08:30', 'en')).toEqual({
      period: 'morning',
      label: 'Morning',
      timeText: '8:30 AM',
    });
    expect(getDayPartInfo('21:15', 'hi')).toEqual({
      period: 'night',
      label: 'रात',
      timeText: '9:15',
    });
    expect(getMealTimingLabel('AFTER_FOOD', 'en')).toBe('After food');
    expect(getMealTimingLabel('BEFORE_FOOD', 'hi')).toBe('खाने से पहले');
    expect(getVerificationBadgeLabel('CLINICIAN_CONFIRMED', 'en')).toBe('Verified by Doctor');
    expect(getVerificationBadgeLabel('CLINICIAN_CONFIRMED', 'hi')).toBe('डॉक्टर द्वारा जाँचा गया');
  });
});
