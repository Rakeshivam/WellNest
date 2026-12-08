import { Injectable } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { loadEnv } from '../../config/env';
import { DatabaseService } from '../../database/database.service';
import { auditEvents } from '../../database/schema';
import { computeAuditEventHash } from './audit-hash';

export interface RecordAuditEventInput {
  readonly facilityId: string;
  readonly actorId: string;
  readonly actorRole: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly action: string;
  readonly requestId: string;
  readonly metadata?: Record<string, unknown>;
}

const GENESIS_PREV_HASH = '0'.repeat(64);

@Injectable()
export class AuditLedgerService {
  constructor(private readonly database: DatabaseService) {}

  async record(input: RecordAuditEventInput): Promise<void> {
    const env = loadEnv();
    const occurredAt = new Date();

    await this.database.runInTenantTransaction(
      { facilityId: input.facilityId, actorId: input.actorId },
      async (tx) => {
        const latest = await tx
          .select({ eventHash: auditEvents.eventHash })
          .from(auditEvents)
          .where(eq(auditEvents.facilityId, input.facilityId))
          .orderBy(desc(auditEvents.occurredAt))
          .limit(1);

        const prevHash = latest[0]?.eventHash ?? GENESIS_PREV_HASH;
        const eventHash = computeAuditEventHash(
          {
            prevHash,
            facilityId: input.facilityId,
            actorId: input.actorId,
            actorRole: input.actorRole,
            resourceType: input.resourceType,
            resourceId: input.resourceId,
            action: input.action,
            requestId: input.requestId,
            occurredAtIso: occurredAt.toISOString(),
          },
          env.AUDIT_HMAC_SECRET,
        );

        await tx.insert(auditEvents).values({
          facilityId: input.facilityId,
          actorId: input.actorId,
          actorRole: input.actorRole,
          resourceType: input.resourceType,
          resourceId: input.resourceId,
          action: input.action,
          requestId: input.requestId,
          metadata: input.metadata ?? {},
          prevHash,
          eventHash,
          occurredAt,
        });
      },
    );
  }
}
