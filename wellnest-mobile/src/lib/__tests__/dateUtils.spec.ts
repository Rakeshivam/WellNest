import { describe, expect, it } from 'vitest';
import { buildDateWindow, getRecoveryDayLabel } from '../dateUtils';

describe('dateUtils', () => {
  it('builds contiguous date selector windows and calculates recovery day numbers', () => {
    const anchor = new Date('2026-06-12T10:00:00Z');
    const windowOptions = buildDateWindow(-1, 3, anchor);

    expect(windowOptions).toHaveLength(3);
    expect(windowOptions[0]?.key).toBe('2026-06-11');
    expect(windowOptions[1]?.key).toBe('2026-06-12');
    expect(windowOptions[2]?.key).toBe('2026-06-13');

    expect(getRecoveryDayLabel('2026-06-05T10:00:00Z', anchor)).toBe('DAY 08');
    expect(getRecoveryDayLabel(undefined, anchor)).toBe('DAY 01');
  });
});
