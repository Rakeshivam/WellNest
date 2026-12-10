import { Injectable } from '@nestjs/common';
import { and, eq, inArray, lte } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { facilities, questions, type QuestionInternalNote } from '../../database/schema';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import { NotificationsService } from '../notifications/notifications.service';

const SYSTEM_SLA_ACTOR_ID = '00000000-0000-0000-0000-000000000001';

/**
 * Evaluates unanswered patient questions against `responseDueAt` SLAs per tenant
 * inside PostgreSQL RLS transactions, escalating overdue items automatically.
 */
@Injectable()
export class QuestionSlaService {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditLedgerService,
    private readonly notifications: NotificationsService,
  ) {}

  async escalateOverdueQuestions(now: Date = new Date()): Promise<{
    readonly facilitiesChecked: number;
    readonly escalatedCount: number;
  }> {
    const facilityRows = (
      await this.database.db
        .select({ id: facilities.id, configuration: facilities.configuration })
        .from(facilities)
    ).filter((f) => f.configuration?.suspended !== true);

    let escalatedCount = 0;

    for (const facility of facilityRows) {
      const escalatedInTenant = await this.database.runInTenantTransaction(
        { facilityId: facility.id, actorId: SYSTEM_SLA_ACTOR_ID },
        async (tx) => {
          const overdue = await tx
            .select()
            .from(questions)
            .where(
              and(
                eq(questions.facilityId, facility.id),
                inArray(questions.status, ['OPEN', 'ASSIGNED']),
                lte(questions.responseDueAt, now),
              ),
            );

          const updatedIds: { id: string; episodeId: string; submittedBy: string }[] = [];

          for (const q of overdue) {
            const slaNote: QuestionInternalNote = {
              actorName: 'SLA Monitor',
              note: `Automated escalation triggered after response SLA elapsed (${q.responseDueAt.toISOString()}).`,
              createdAt: now.toISOString(),
            };
            await tx
              .update(questions)
              .set({
                status: 'ESCALATED',
                priority: 'HIGH',
                internalNotes: [...(q.internalNotes ?? []), slaNote],
              })
              .where(eq(questions.id, q.id));

            updatedIds.push({
              id: q.id,
              episodeId: q.episodeId,
              submittedBy: q.submittedBy,
            });
          }

          return updatedIds;
        },
      );

      for (const item of escalatedInTenant) {
        escalatedCount += 1;
        await this.audit.record({
          facilityId: facility.id,
          actorId: SYSTEM_SLA_ACTOR_ID,
          actorRole: 'SYSTEM',
          resourceType: 'PATIENT_QUESTION',
          resourceId: item.id,
          action: 'AUTO_ESCALATE_QUESTION_SLA',
          requestId: `worker-sla-${item.id}`,
          metadata: { episodeId: item.episodeId, escalatedAt: now.toISOString() },
        });
        await this.notifications.scheduleSafeReminder({
          templateKey: 'QUESTION_ANSWERED',
          referenceId: item.episodeId,
          facilityId: facility.id,
          recipientUserId: item.submittedBy,
        });
      }
    }

    return {
      facilitiesChecked: facilityRows.length,
      escalatedCount,
    };
  }
}
