import { createHmac } from 'node:crypto';

export interface AuditHashPayload {
  readonly prevHash: string;
  readonly facilityId: string;
  readonly actorId: string;
  readonly actorRole: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly action: string;
  readonly requestId: string;
  readonly occurredAtIso: string;
}

/**
 * Computes a facility-scoped HMAC-SHA256 hash linking each audit record to
 * the previous record so unauthorized ledger modification is detectable.
 */
export function computeAuditEventHash(payload: AuditHashPayload, hmacSecret: string): string {
  const canonical = [
    payload.prevHash,
    payload.facilityId,
    payload.actorId,
    payload.actorRole,
    payload.resourceType,
    payload.resourceId,
    payload.action,
    payload.requestId,
    payload.occurredAtIso,
  ].join('|');

  return createHmac('sha256', hmacSecret).update(canonical).digest('hex');
}
