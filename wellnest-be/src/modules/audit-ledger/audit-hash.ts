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

export interface VerifiableAuditRecord extends AuditHashPayload {
  readonly id: string;
  readonly eventHash: string;
}

export interface ChainVerificationSummary {
  readonly totalEvents: number;
  readonly validEvents: number;
  readonly verifiedPercent: number;
  readonly brokenEventIds: string[];
  readonly hashValidityById: Record<string, boolean>;
}

const GENESIS_PREV_HASH = '0'.repeat(64);

/**
 * Verifies every audit event's HMAC-SHA256 digest and confirms its prevHash links
 * cleanly to genesis or an earlier verified event in the same facility ledger.
 */
export function verifyAuditChain(
  eventsAscending: readonly VerifiableAuditRecord[],
  hmacSecret: string,
): ChainVerificationSummary {
  const knownValidHashes = new Set<string>([GENESIS_PREV_HASH]);
  const brokenEventIds: string[] = [];
  const hashValidityById: Record<string, boolean> = {};
  let validEvents = 0;

  for (const event of eventsAscending) {
    const expectedHash = computeAuditEventHash(event, hmacSecret);
    const linksToPrior = knownValidHashes.has(event.prevHash);
    const hashMatches = event.eventHash === expectedHash;
    const isValid = hashMatches && linksToPrior;

    hashValidityById[event.id] = isValid;
    if (isValid) {
      validEvents++;
      knownValidHashes.add(event.eventHash);
    } else {
      brokenEventIds.push(event.id);
    }
  }

  const totalEvents = eventsAscending.length;
  const verifiedPercent = totalEvents === 0 ? 100 : Math.round((validEvents / totalEvents) * 100);

  return {
    totalEvents,
    validEvents,
    verifiedPercent,
    brokenEventIds,
    hashValidityById,
  };
}
