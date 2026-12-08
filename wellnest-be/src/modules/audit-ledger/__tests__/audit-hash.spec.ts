import { describe, expect, it } from 'vitest';
import { computeAuditEventHash, verifyAuditChain } from '../audit-hash';

describe('computeAuditEventHash & verifyAuditChain', () => {
  const secret = 'test-audit-secret-key-minimum-32-chars!!';

  it('produces deterministic chained HMAC-SHA256 digests and detects payload tampering', () => {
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

  it('verifies a complete linked ledger at 100% and flags tampered rows', () => {
    const genesis = '0'.repeat(64);
    const e1Payload = {
      prevHash: genesis,
      facilityId: 'fac-1',
      actorId: 'staff-1',
      actorRole: 'CLINICIAN',
      resourceType: 'CARE_EPISODE',
      resourceId: 'ep-1',
      action: 'CREATE_EPISODE',
      requestId: 'req-1',
      occurredAtIso: '2026-12-08T09:00:00.000Z',
    };
    const h1 = computeAuditEventHash(e1Payload, secret);

    const e2Payload = {
      prevHash: h1,
      facilityId: 'fac-1',
      actorId: 'admin-1',
      actorRole: 'FACILITY_ADMIN',
      resourceType: 'BREAK_GLASS_ACCESS',
      resourceId: 'bg-1',
      action: 'BREAK_GLASS_GRANTED',
      requestId: 'req-2',
      occurredAtIso: '2026-12-08T09:05:00.000Z',
    };
    const h2 = computeAuditEventHash(e2Payload, secret);

    const clean = verifyAuditChain(
      [
        { id: 'evt-1', ...e1Payload, eventHash: h1 },
        { id: 'evt-2', ...e2Payload, eventHash: h2 },
      ],
      secret,
    );
    expect(clean.verifiedPercent).toBe(100);
    expect(clean.brokenEventIds).toEqual([]);

    const tampered = verifyAuditChain(
      [
        { id: 'evt-1', ...e1Payload, action: 'TAMPERED', eventHash: h1 },
        { id: 'evt-2', ...e2Payload, eventHash: h2 },
      ],
      secret,
    );
    expect(tampered.verifiedPercent).toBe(0);
    expect(tampered.brokenEventIds).toEqual(['evt-1', 'evt-2']);
  });
});
