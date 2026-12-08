import { describe, expect, it } from 'vitest';
import { computeAuditEventHash } from '../audit-hash';

describe('computeAuditEventHash', () => {
  it('produces deterministic chained HMAC-SHA256 digests and detects payload tampering', () => {
    const secret = 'test-audit-secret-key-minimum-32-chars!!';
    const basePayload = {
      prevHash: '0'.repeat(64),
      facilityId: '11111111-1111-1111-1111-111111111111',
      actorId: '22222222-2222-2222-2222-222222222222',
      actorRole: 'CLINICIAN',
      resourceType: 'CARE_PLAN_VERSION',
      resourceId: '33333333-3333-3333-3333-333333333333',
      action: 'PUBLISH_PLAN',
      requestId: 'req-123',
      occurredAtIso: '2026-12-08T09:00:00.000Z',
    };

    const hashA = computeAuditEventHash(basePayload, secret);
    const hashB = computeAuditEventHash(basePayload, secret);
    const tampered = computeAuditEventHash({ ...basePayload, actorRole: 'COORDINATOR' }, secret);

    expect(hashA).toHaveLength(64);
    expect(hashA).toBe(hashB);
    expect(tampered).not.toBe(hashA);
  });
});
