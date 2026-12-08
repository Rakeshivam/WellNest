import { createHmac } from 'node:crypto';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, gte, sql } from 'drizzle-orm';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { loadEnv } from '../../config/env';
import { DatabaseService } from '../../database/database.service';
import {
  auditEvents,
  breakGlassAccesses,
  careEpisodes,
  patientLinks,
  staffUsers,
} from '../../database/schema';
import { computeAuditEventHash, verifyAuditChain } from './audit-hash';
import type { BreakGlassCreateDto, BreakGlassReviewDto } from './audit-ledger.dto';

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

function formatActorDisplay(
  actorId: string,
  actorRole: string,
  staffMap: Map<string, { displayName: string; role: string }>,
): string {
  const staff = staffMap.get(actorId);
  if (staff) return staff.displayName;
  if (actorRole === 'PATIENT') return 'Patient Account';
  if (actorRole === 'CAREGIVER') return 'Authorized Caregiver';
  if (actorRole === 'SYSTEM') return 'Import Service';
  return `Actor ${actorId.slice(0, 8)}`;
}

@Injectable()
export class AuditLedgerService {
  constructor(private readonly database: DatabaseService) {}

  async record(input: RecordAuditEventInput): Promise<void> {
    const env = loadEnv();
    const occurredAt = new Date();

    await this.database.runInTenantTransaction(
      { facilityId: input.facilityId, actorId: input.actorId },
      async (tx) => {
        // Serialize facility hash chaining so concurrent requests never branch prevHash.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${input.facilityId}))`);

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

  async getGovernanceDashboard(
    actor: AuthenticatedActor,
    options?: { eventType?: string; timeframe?: 'today' | '7d' | 'all' },
  ) {
    if (!actor.facilityId) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;
    const env = loadEnv();
    const now = new Date();

    const staffList = await this.database.db
      .select({ id: staffUsers.id, displayName: staffUsers.displayName, role: staffUsers.role })
      .from(staffUsers)
      .where(eq(staffUsers.facilityId, facilityId));
    const staffMap = new Map(staffList.map((s) => [s.id, s]));

    return this.database.runInTenantTransaction({ facilityId, actorId: actor.id }, async (tx) => {
      const allAscending = await tx
        .select()
        .from(auditEvents)
        .where(eq(auditEvents.facilityId, facilityId))
        .orderBy(asc(auditEvents.occurredAt));

      const chainSummary = verifyAuditChain(
        allAscending.map((e) => ({
          id: e.id,
          prevHash: e.prevHash,
          facilityId: e.facilityId,
          actorId: e.actorId,
          actorRole: e.actorRole,
          resourceType: e.resourceType,
          resourceId: e.resourceId,
          action: e.action,
          requestId: e.requestId,
          occurredAtIso: e.occurredAt.toISOString(),
          eventHash: e.eventHash,
        })),
        env.AUDIT_HMAC_SECRET,
      );

      const episodes = await tx
        .select({
          id: careEpisodes.id,
          encounterRef: careEpisodes.encounterRef,
          externalPatientRef: patientLinks.externalPatientRef,
        })
        .from(careEpisodes)
        .innerJoin(patientLinks, eq(careEpisodes.patientLinkId, patientLinks.id))
        .where(eq(careEpisodes.facilityId, facilityId));
      const episodeMap = new Map(episodes.map((ep) => [ep.id, ep]));

      const bgRows = await tx
        .select()
        .from(breakGlassAccesses)
        .where(eq(breakGlassAccesses.facilityId, facilityId))
        .orderBy(desc(breakGlassAccesses.createdAt));

      const breakGlassSessions = bgRows.map((bg) => {
        const staff = staffMap.get(bg.adminUserId);
        const ep = episodeMap.get(bg.episodeId);
        const reviewer = bg.reviewedBy ? staffMap.get(bg.reviewedBy) : undefined;
        return {
          id: bg.id,
          clinicianName: staff?.displayName ?? 'Clinician Staff',
          clinicianRole: staff?.role ?? 'CLINICIAN',
          episodeId: bg.episodeId,
          encounterRef: ep?.encounterRef ?? bg.episodeId.slice(0, 8),
          patientRef: ep?.externalPatientRef ?? 'Patient Record',
          reasonCode: bg.reasonCode,
          justification: bg.justification,
          expiresAt: bg.expiresAt.toISOString(),
          reviewedByName: reviewer?.displayName ?? null,
          reviewedAt: bg.reviewedAt ? bg.reviewedAt.toISOString() : null,
          createdAt: bg.createdAt.toISOString(),
          isActive: bg.expiresAt.getTime() > now.getTime() && bg.reviewedAt === null,
          needsReview: bg.reviewedAt === null,
        };
      });

      const timeframe = options?.timeframe ?? 'all';
      const cutoff =
        timeframe === 'today'
          ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
          : timeframe === '7d'
            ? new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
            : null;

      const filteredDesc = await tx
        .select()
        .from(auditEvents)
        .where(
          cutoff
            ? and(eq(auditEvents.facilityId, facilityId), gte(auditEvents.occurredAt, cutoff))
            : eq(auditEvents.facilityId, facilityId),
        )
        .orderBy(desc(auditEvents.occurredAt))
        .limit(100);

      const typeFilter = options?.eventType?.trim().toUpperCase();
      const events = filteredDesc
        .filter((e) => {
          if (!typeFilter || typeFilter === 'ALL') return true;
          return (
            e.action.toUpperCase().includes(typeFilter) ||
            e.resourceType.toUpperCase().includes(typeFilter)
          );
        })
        .slice(0, 50)
        .map((e) => {
          const metaEpisodeId =
            typeof e.metadata.episodeId === 'string' ? e.metadata.episodeId : undefined;
          const directEp =
            episodeMap.get(e.resourceId) ??
            (metaEpisodeId ? episodeMap.get(metaEpisodeId) : undefined);

          return {
            id: e.id,
            actorId: e.actorId,
            actorName: formatActorDisplay(e.actorId, e.actorRole, staffMap),
            actorRole: e.actorRole,
            resourceType: e.resourceType,
            resourceId: e.resourceId,
            action: e.action,
            requestId: e.requestId,
            subjectEncounterRef:
              directEp?.encounterRef ??
              (typeof e.metadata.encounterRef === 'string' ? e.metadata.encounterRef : null),
            subjectPatientRef:
              directEp?.externalPatientRef ??
              (typeof e.metadata.patientRef === 'string' ? e.metadata.patientRef : null),
            metadata: e.metadata,
            prevHash: e.prevHash,
            eventHash: e.eventHash,
            chainValid: chainSummary.hashValidityById[e.id] ?? true,
            occurredAt: e.occurredAt.toISOString(),
          };
        });

      const latestEvent = allAscending[allAscending.length - 1];

      return {
        totalEvents: chainSummary.totalEvents,
        chainVerifiedPercent: chainSummary.verifiedPercent,
        latestCheckpointAt: latestEvent
          ? latestEvent.occurredAt.toISOString()
          : now.toISOString(),
        activeBreakGlassCount: breakGlassSessions.filter((b) => b.isActive).length,
        pendingReviewCount: breakGlassSessions.filter((b) => b.needsReview).length,
        breakGlassSessions,
        events,
      };
    });
  }

  async grantBreakGlassAccess(
    actor: AuthenticatedActor,
    dto: BreakGlassCreateDto,
    requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;
    const expiresAt = new Date(Date.now() + dto.durationMinutes * 60 * 1000);

    const created = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [episode] = await tx
          .select()
          .from(careEpisodes)
          .where(and(eq(careEpisodes.id, dto.episodeId), eq(careEpisodes.facilityId, facilityId)))
          .limit(1);

        if (!episode) {
          throw new NotFoundException('Target care episode not found in this facility.');
        }

        const [row] = await tx
          .insert(breakGlassAccesses)
          .values({
            facilityId,
            adminUserId: actor.id,
            episodeId: dto.episodeId,
            reasonCode: dto.reasonCode,
            justification: dto.justification.trim(),
            expiresAt,
          })
          .returning();

        return { row: row!, episode };
      },
    );

    await this.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'BREAK_GLASS_ACCESS',
      resourceId: created.row.id,
      action: 'BREAK_GLASS_GRANTED',
      requestId,
      metadata: {
        episodeId: dto.episodeId,
        encounterRef: created.episode.encounterRef,
        reasonCode: dto.reasonCode,
        expiresAt: expiresAt.toISOString(),
      },
    });

    return {
      id: created.row.id,
      episodeId: created.row.episodeId,
      reasonCode: created.row.reasonCode,
      expiresAt: created.row.expiresAt.toISOString(),
    };
  }

  async reviewBreakGlassAccess(
    actor: AuthenticatedActor,
    breakGlassId: string,
    dto: BreakGlassReviewDto,
    requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;
    const now = new Date();

    const updated = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(breakGlassAccesses)
          .where(
            and(
              eq(breakGlassAccesses.id, breakGlassId),
              eq(breakGlassAccesses.facilityId, facilityId),
            ),
          )
          .limit(1);

        if (!existing) {
          throw new NotFoundException('Break-glass session not found.');
        }

        const [saved] = await tx
          .update(breakGlassAccesses)
          .set({
            reviewedBy: actor.id,
            reviewedAt: now,
          })
          .where(eq(breakGlassAccesses.id, breakGlassId))
          .returning();

        return saved!;
      },
    );

    await this.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'BREAK_GLASS_ACCESS',
      resourceId: updated.id,
      action: 'REVIEW_BREAK_GLASS_ACCESS',
      requestId,
      metadata: {
        episodeId: updated.episodeId,
        reviewNote: dto.reviewNote?.trim() ?? 'Compliance review verified',
      },
    });

    return {
      id: updated.id,
      reviewedAt: updated.reviewedAt!.toISOString(),
      reviewedBy: updated.reviewedBy!,
    };
  }

  async exportSignedLedger(actor: AuthenticatedActor, requestId: string) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;
    const env = loadEnv();
    const exportedAt = new Date().toISOString();

    await this.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'AUDIT_LEDGER',
      resourceId: facilityId,
      action: 'EXPORT_SIGNED_AUDIT_LEDGER',
      requestId,
      metadata: { exportedAt },
    });

    const events = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        return tx
          .select()
          .from(auditEvents)
          .where(eq(auditEvents.facilityId, facilityId))
          .orderBy(asc(auditEvents.occurredAt));
      },
    );

    const summary = verifyAuditChain(
      events.map((e) => ({
        id: e.id,
        prevHash: e.prevHash,
        facilityId: e.facilityId,
        actorId: e.actorId,
        actorRole: e.actorRole,
        resourceType: e.resourceType,
        resourceId: e.resourceId,
        action: e.action,
        requestId: e.requestId,
        occurredAtIso: e.occurredAt.toISOString(),
        eventHash: e.eventHash,
      })),
      env.AUDIT_HMAC_SECRET,
    );

    const exportDigest = createHmac('sha256', env.AUDIT_HMAC_SECRET)
      .update(
        `${facilityId}|${exportedAt}|${summary.totalEvents}|${events[events.length - 1]?.eventHash ?? GENESIS_PREV_HASH}`,
      )
      .digest('hex');

    return {
      exportedAt,
      facilityId,
      totalEvents: summary.totalEvents,
      verifiedPercent: summary.verifiedPercent,
      exportDigest,
      events: events.map((e) => ({
        id: e.id,
        occurredAt: e.occurredAt.toISOString(),
        actorId: e.actorId,
        actorRole: e.actorRole,
        resourceType: e.resourceType,
        resourceId: e.resourceId,
        action: e.action,
        prevHash: e.prevHash,
        eventHash: e.eventHash,
      })),
    };
  }
}
