import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, isNotNull } from 'drizzle-orm';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { DatabaseService } from '../../database/database.service';
import {
  carePlans,
  carePlanVersions,
  medicationDiscrepancies,
  medicationStatements,
  questions,
  staffUsers,
} from '../../database/schema';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import { CareEpisodesService } from '../care-episodes/care-episodes.service';
import { detectMedicationDiscrepancies } from './discrepancy-detector';
import type {
  MedicationDiscrepancyResolveDto,
  MedicationReportIssueDto,
  MedicationStatementInputDto,
} from './medication-reconciliation.dto';

@Injectable()
export class MedicationReconciliationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly careEpisodes: CareEpisodesService,
    private readonly audit: AuditLedgerService,
  ) {}

  async listEpisodeMedications(
    actor: AuthenticatedActor,
    episodeId: string,
    draftVersionId?: string,
  ) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(
      actor,
      episodeId,
      'VIEW_MEDICATIONS',
    );
    const facilityId = resolved.facility.id;

    const staff = await this.database.db
      .select({ id: staffUsers.id, displayName: staffUsers.displayName })
      .from(staffUsers)
      .where(eq(staffUsers.facilityId, facilityId));
    const staffNames = new Map(staff.map((s) => [s.id, s.displayName]));

    return this.database.runInTenantTransaction({ facilityId, actorId: actor.id }, async (tx) => {
      const [plan] = await tx
        .select()
        .from(carePlans)
        .where(eq(carePlans.episodeId, episodeId))
        .limit(1);

      if (!plan) {
        return { planVersionId: null, versionNumber: null, statements: [], discrepancies: [] };
      }

      const targetVersion =
        draftVersionId && actor.kind === 'STAFF'
          ? (
              await tx
                .select()
                .from(carePlanVersions)
                .where(
                  and(eq(carePlanVersions.id, draftVersionId), eq(carePlanVersions.planId, plan.id)),
                )
                .limit(1)
            )[0] ?? null
          : (
              await tx
                .select()
                .from(carePlanVersions)
                .where(
                  and(eq(carePlanVersions.planId, plan.id), isNotNull(carePlanVersions.publishedAt)),
                )
                .orderBy(desc(carePlanVersions.versionNumber))
                .limit(1)
            )[0] ?? null;

      if (!targetVersion) {
        return { planVersionId: null, versionNumber: null, statements: [], discrepancies: [] };
      }

      const rows = await tx
        .select()
        .from(medicationStatements)
        .where(eq(medicationStatements.planVersionId, targetVersion.id))
        .orderBy(asc(medicationStatements.createdAt));

      const discrepancies = await tx
        .select()
        .from(medicationDiscrepancies)
        .where(eq(medicationDiscrepancies.planVersionId, targetVersion.id))
        .orderBy(desc(medicationDiscrepancies.createdAt));

      return {
        planVersionId: targetVersion.id,
        versionNumber: targetVersion.versionNumber,
        statements: rows.map((m) => ({
          id: m.id,
          listBucket: m.listBucket,
          reconciliationAction: m.reconciliationAction,
          rawSourceText: m.rawSourceText,
          structuredFields: m.structuredFields,
          verificationState: m.verificationState,
          verifierName: m.verifierId ? (staffNames.get(m.verifierId) ?? null) : null,
          verifierRole: m.verifierRole,
          verifiedAt: m.verifiedAt ? m.verifiedAt.toISOString() : null,
          createdAt: m.createdAt.toISOString(),
        })),
        discrepancies: discrepancies.map((d) => ({
          id: d.id,
          homeStatementId: d.homeStatementId,
          dischargeStatementId: d.dischargeStatementId,
          discrepancyType: d.discrepancyType,
          resolutionState: d.resolutionState,
          resolutionNote: d.resolutionNote,
          resolvedAt: d.resolvedAt ? d.resolvedAt.toISOString() : null,
        })),
      };
    });
  }

  async addMedicationToDraft(
    actor: AuthenticatedActor,
    versionId: string,
    dto: MedicationStatementInputDto,
    requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;

    const inserted = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [version] = await tx
          .select()
          .from(carePlanVersions)
          .where(
            and(eq(carePlanVersions.id, versionId), eq(carePlanVersions.facilityId, facilityId)),
          )
          .limit(1);

        if (!version) {
          throw new NotFoundException('Care plan version not found.');
        }
        if (version.publishedAt) {
          throw new BadRequestException(
            'Cannot add or modify medications on an immutable published care plan snapshot.',
          );
        }

        const isClinicianPreVerified =
          dto.listBucket === 'RECONCILED' &&
          (actor.staffRole === 'CLINICIAN' || actor.staffRole === 'PHARMACIST');

        const [created] = await tx
          .insert(medicationStatements)
          .values({
            facilityId,
            planVersionId: versionId,
            listBucket: dto.listBucket,
            reconciliationAction: dto.reconciliationAction ?? null,
            rawSourceText: dto.rawSourceText.trim(),
            structuredFields: dto.structuredFields,
            verificationState: isClinicianPreVerified ? 'VERIFIED' : 'UNVERIFIED',
            verifierId: isClinicianPreVerified ? actor.id : null,
            verifierRole: isClinicianPreVerified ? actor.staffRole : null,
            verifiedAt: isClinicianPreVerified ? new Date() : null,
            sourceDocumentId: dto.sourceDocumentId ?? null,
          })
          .returning();

        // Recompute discrepancies cleanly between HOME and DISCHARGE buckets
        const allMeds = await tx
          .select()
          .from(medicationStatements)
          .where(eq(medicationStatements.planVersionId, versionId));

        const homeList = allMeds.filter((m) => m.listBucket === 'HOME');
        const dischargeList = allMeds.filter((m) => m.listBucket === 'DISCHARGE');
        const detected = detectMedicationDiscrepancies({ homeList, dischargeList });

        const existingDiscrepancies = await tx
          .select()
          .from(medicationDiscrepancies)
          .where(eq(medicationDiscrepancies.planVersionId, versionId));

        for (const item of detected) {
          const alreadyLogged = existingDiscrepancies.some(
            (e) =>
              e.discrepancyType === item.discrepancyType &&
              e.homeStatementId === item.homeStatementId &&
              e.dischargeStatementId === item.dischargeStatementId,
          );
          if (!alreadyLogged) {
            await tx.insert(medicationDiscrepancies).values({
              facilityId,
              planVersionId: versionId,
              homeStatementId: item.homeStatementId,
              dischargeStatementId: item.dischargeStatementId,
              discrepancyType: item.discrepancyType,
              resolutionState: 'OPEN',
            });
          }
        }

        return created!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'MEDICATION_STATEMENT',
      resourceId: inserted.id,
      action: 'ADD_MEDICATION_STATEMENT',
      requestId,
    });

    return {
      id: inserted.id,
      listBucket: inserted.listBucket,
      verificationState: inserted.verificationState,
    };
  }

  async verifyMedication(actor: AuthenticatedActor, medId: string, requestId: string) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;

    const verified = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [med] = await tx
          .select()
          .from(medicationStatements)
          .where(
            and(
              eq(medicationStatements.id, medId),
              eq(medicationStatements.facilityId, facilityId),
            ),
          )
          .limit(1);

        if (!med) {
          throw new NotFoundException('Medication statement not found.');
        }

        const [version] = await tx
          .select()
          .from(carePlanVersions)
          .where(eq(carePlanVersions.id, med.planVersionId))
          .limit(1);

        if (version?.publishedAt) {
          throw new BadRequestException(
            'Cannot mutate medications belonging to an immutable published snapshot.',
          );
        }

        const now = new Date();
        const [updated] = await tx
          .update(medicationStatements)
          .set({
            verificationState: 'VERIFIED',
            verifierId: actor.id,
            verifierRole: actor.staffRole,
            verifiedAt: now,
          })
          .where(eq(medicationStatements.id, medId))
          .returning();

        return updated!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'MEDICATION_STATEMENT',
      resourceId: verified.id,
      action: 'VERIFY_MEDICATION_STATEMENT',
      requestId,
    });

    return {
      id: verified.id,
      verificationState: verified.verificationState,
      verifiedAt: verified.verifiedAt!.toISOString(),
    };
  }

  async resolveDiscrepancy(
    actor: AuthenticatedActor,
    discrepancyId: string,
    dto: MedicationDiscrepancyResolveDto,
    requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;

    const resolved = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [row] = await tx
          .select()
          .from(medicationDiscrepancies)
          .where(
            and(
              eq(medicationDiscrepancies.id, discrepancyId),
              eq(medicationDiscrepancies.facilityId, facilityId),
            ),
          )
          .limit(1);

        if (!row) {
          throw new NotFoundException('Medication discrepancy not found.');
        }

        const now = new Date();
        const [updated] = await tx
          .update(medicationDiscrepancies)
          .set({
            resolutionState: 'RESOLVED',
            resolvedBy: actor.id,
            resolvedAt: now,
            resolutionNote: `${dto.reconciliationAction}: ${dto.resolutionNote.trim()}`,
          })
          .where(eq(medicationDiscrepancies.id, discrepancyId))
          .returning();

        const [planVersion] = await tx
          .select()
          .from(carePlanVersions)
          .where(eq(carePlanVersions.id, row.planVersionId))
          .limit(1);

        if (planVersion && !planVersion.publishedAt) {
          const sourceId = row.dischargeStatementId ?? row.homeStatementId;
          const [sourceMed] = sourceId
            ? await tx
                .select()
                .from(medicationStatements)
                .where(eq(medicationStatements.id, sourceId))
                .limit(1)
            : [];

          if (sourceMed) {
            const existingReconciled = await tx
              .select()
              .from(medicationStatements)
              .where(
                and(
                  eq(medicationStatements.planVersionId, row.planVersionId),
                  eq(medicationStatements.listBucket, 'RECONCILED'),
                ),
              );

            const matchingReconciled = existingReconciled.find(
              (m) =>
                m.structuredFields.name.trim().toLowerCase() ===
                sourceMed.structuredFields.name.trim().toLowerCase(),
            );

            if (matchingReconciled) {
              await tx
                .update(medicationStatements)
                .set({
                  reconciliationAction: dto.reconciliationAction,
                  verificationState: 'VERIFIED',
                  verifierId: actor.id,
                  verifierRole: actor.staffRole,
                  verifiedAt: now,
                })
                .where(eq(medicationStatements.id, matchingReconciled.id));
            } else {
              await tx.insert(medicationStatements).values({
                facilityId,
                planVersionId: row.planVersionId,
                listBucket: 'RECONCILED',
                reconciliationAction: dto.reconciliationAction,
                rawSourceText: `${dto.resolutionNote.trim()} (${sourceMed.rawSourceText})`,
                structuredFields: sourceMed.structuredFields,
                verificationState: 'VERIFIED',
                verifierId: actor.id,
                verifierRole: actor.staffRole,
                verifiedAt: now,
                sourceDocumentId: sourceMed.sourceDocumentId,
              });
            }
          }
        }

        return updated!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'MEDICATION_DISCREPANCY',
      resourceId: resolved.id,
      action: 'RESOLVE_MEDICATION_DISCREPANCY',
      requestId,
    });

    return {
      id: resolved.id,
      resolutionState: resolved.resolutionState,
      resolvedAt: resolved.resolvedAt!.toISOString(),
    };
  }

  async reportMedicationIssue(
    actor: AuthenticatedActor,
    episodeId: string,
    medId: string,
    dto: MedicationReportIssueDto,
    requestId: string,
  ) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(
      actor,
      episodeId,
      'SUBMIT_QUESTIONS',
    );
    const facilityId = resolved.facility.id;

    const question = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [med] = await tx
          .select()
          .from(medicationStatements)
          .where(
            and(
              eq(medicationStatements.id, medId),
              eq(medicationStatements.facilityId, facilityId),
            ),
          )
          .limit(1);

        if (!med) {
          throw new NotFoundException('Medication record not found in this episode.');
        }

        const [created] = await tx
          .insert(questions)
          .values({
            facilityId,
            episodeId,
            submittedBy: actor.id,
            category: 'MEDICATION_CONCERN',
            messageText: `[Med: ${med.structuredFields.name}] ${dto.note.trim()}`,
            emergencyNoticeAcknowledged: true,
            queueId: 'PHARMACY_MED_SAFETY',
            status: 'OPEN',
            responseDueAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          })
          .returning();

        return created!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: resolved.accessMode,
      resourceType: 'MEDICATION_STATEMENT',
      resourceId: medId,
      action: 'REPORT_MEDICATION_ISSUE',
      requestId,
      metadata: { questionId: question.id },
    });

    return {
      reported: true,
      questionId: question.id,
      status: question.status,
    };
  }
}
