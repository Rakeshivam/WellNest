import { describe, expect, it } from 'vitest';
import { buildPrivacySafePushPayload } from '../notification-sanitizer';

describe('buildPrivacySafePushPayload', () => {
  it('emits generic lock-screen safe push text with opaque episode ID only', () => {
    const payload = buildPrivacySafePushPayload({
      templateKey: 'CARE_PLAN_PUBLISHED',
      episodeId: '99999999-9999-9999-9999-999999999999',
    });

    expect(payload.title).toBe('Wellnest Care Plan Ready');
    expect(payload.body).not.toMatch(/mg|tablet|diagnosis|surgery|wound/i);
    expect(payload.data).toEqual({
      templateKey: 'CARE_PLAN_PUBLISHED',
      episodeId: '99999999-9999-9999-9999-999999999999',
    });
  });
});
