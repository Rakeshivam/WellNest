import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, isNotNull } from 'drizzle-orm';
import {
  canTransitionPlanVerification,
  evaluatePlanPublishReadiness,
  type StaffRole,
  type VerificationState,
} from '@wellnest/validation';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { DatabaseService, type WellnestDb } from '../../database/database.service';
import {
  careEpisodes,
  carePlans,
  carePlanVersions,
  followUps,
  instructions,
  medicationDiscrepancies,
  medicationStatements,
  patientAcknowledgements,
  staffUsers,
  warningSigns,
} from '../../database/schema';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import { CareEpisodesService } from '../care-episodes/care-episodes.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CarePlanPdfService, type CarePlanPdfMedicationItem } from './care-plan-pdf.service';
import { computeDetailedPlanDiff } from './care-plans.domain';
import type { CarePlanDraftCreateDto, PatientAcknowledgementDto } from './care-plans.dto';

@Injectable()
export class CarePlansService {
  constructor(
    private readonly database: DatabaseService,
    private readonly careEpisodes: CareEpisodesService,
    private readonly audit: AuditLedgerService,
    private readonly notifications: NotificationsService,
    private readonly carePlanPdf: CarePlanPdfService,
  ) {}

  private async loadVersionPayload(tx: WellnestDb, versionId: string) {
    // Run sequentially because pg PoolClient executes one query at a time inside a transaction.
    const instRows = await tx
      .select()
      .from(instructions)
      .where(eq(instructions.planVersionId, versionId))
      .orderBy(asc(instructions.displayOrder));
    const warnRows = await tx
      .select()
      .from(warningSigns)
      .where(eq(warningSigns.planVersionId, versionId))
      .orderBy(asc(warningSigns.displayOrder));
    const followUpRows = await tx
      .select()
      .from(followUps)
      .where(eq(followUps.planVersionId, versionId));

    return { instRows, warnRows, followUpRows };
  }

  private async getStaffDisplayNames(facilityId: string) {
    const staff = await this.database.db
      .select({ id: staffUsers.id, displayName: staffUsers.displayName, role: staffUsers.role })
      .from(staffUsers)
      .where(eq(staffUsers.facilityId, facilityId));
    return new Map(staff.map((s) => [s.id, s]));
  }

  async getEpisodeCarePlan(actor: AuthenticatedActor, episodeId: string, requestId: string) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId, 'VIEW_PLAN');
    const staffMap = await this.getStaffDisplayNames(resolved.facility.id);

    const payload = await this.database.runInTenantTransaction(
      { facilityId: resolved.facility.id, actorId: actor.id },
      async (tx) => {
        const [plan] = await tx
          .select()
          .from(carePlans)
          .where(eq(carePlans.episodeId, episodeId))
          .limit(1);

        if (!plan) {
          return {
            hasPublishedPlan: false,
            episode: {
              episodeId: resolved.episode.id,
              pathway: resolved.episode.pathway,
              status: resolved.episode.status,
              startedAt: resolved.episode.startedAt.toISOString(),
              facilityName: resolved.facility.name,
              emergencyPhone: resolved.facility.emergencyPhone,
              afterHoursRoute: resolved.facility.afterHoursRoute,
              accessMode: resolved.accessMode,
            },
            currentVersion: null,
            instructions: [],
            warningSigns: [],
            followUps: [],
            diff: null,
            currentAcknowledgement: null,
            previousAcknowledgement: null,
          };
        }

        const publishedVersions = await tx
          .select()
          .from(carePlanVersions)
          .where(
            and(eq(carePlanVersions.planId, plan.id), isNotNull(carePlanVersions.publishedAt)),
          )
          .orderBy(desc(carePlanVersions.versionNumber));

        const current = publishedVersions[0] ?? null;
        if (!current) {
          return {
            hasPublishedPlan: false,
            episode: {
              episodeId: resolved.episode.id,
              pathway: resolved.episode.pathway,
              status: resolved.episode.status,
              startedAt: resolved.episode.startedAt.toISOString(),
              facilityName: resolved.facility.name,
              emergencyPhone: resolved.facility.emergencyPhone,
              afterHoursRoute: resolved.facility.afterHoursRoute,
              accessMode: resolved.accessMode,
            },
            currentVersion: null,
            instructions: [],
            warningSigns: [],
            followUps: [],
            diff: null,
            currentAcknowledgement: null,
            previousAcknowledgement: null,
          };
        }

        const currentDetails = await this.loadVersionPayload(tx, current.id);
        const prev = publishedVersions[1] ?? null;
        const prevDetails = prev ? await this.loadVersionPayload(tx, prev.id) : null;

        const diff = computeDetailedPlanDiff(
          prev && prevDetails
            ? {
                reasonForVisitApproved: prev.reasonForVisitApproved,
                instructions: prevDetails.instRows,
                warningSigns: prevDetails.warnRows,
              }
            : null,
          {
            reasonForVisitApproved: current.reasonForVisitApproved,
            instructions: currentDetails.instRows,
            warningSigns: currentDetails.warnRows,
          },
        );

        const acks = await tx
          .select()
          .from(patientAcknowledgements)
          .where(eq(patientAcknowledgements.episodeId, episodeId))
          .orderBy(desc(patientAcknowledgements.acknowledgedAt));

        const currentAck = acks.find((a) => a.planVersionId === current.id) ?? null;
        const prevAck = prev ? acks.find((a) => a.planVersionId === prev.id) ?? null : null;
        const author = staffMap.get(current.authorId);

        return {
          hasPublishedPlan: true,
          episode: {
            episodeId: resolved.episode.id,
            pathway: resolved.episode.pathway,
            status: resolved.episode.status,
            startedAt: resolved.episode.startedAt.toISOString(),
            facilityName: resolved.facility.name,
            emergencyPhone: resolved.facility.emergencyPhone,
            afterHoursRoute: resolved.facility.afterHoursRoute,
            accessMode: resolved.accessMode,
          },
          currentVersion: {
            id: current.id,
            versionNumber: current.versionNumber,
            reasonForVisitApproved: current.reasonForVisitApproved,
            sourceRef: current.sourceRef,
            language: current.language,
            verificationState: current.verificationState,
            authorName: author?.displayName ?? 'Attending Clinician',
            authorRole: author?.role ?? 'CLINICIAN',
            changeSummary: current.changeSummary ?? diff.summaryText,
            publishedAt: current.publishedAt!.toISOString(),
            previousVersionNumber: prev?.versionNumber ?? null,
            previousPublishedAt: prev?.publishedAt ? prev.publishedAt.toISOString() : null,
          },
          instructions: currentDetails.instRows.map((i) => ({
            id: i.id,
            category: i.category,
            approvedText: i.approvedText,
            sourceRef: i.sourceRef,
            verificationState: i.verificationState,
            displayOrder: i.displayOrder,
          })),
          warningSigns: currentDetails.warnRows.map((w) => ({
            id: w.id,
            approvedText: w.approvedText,
            actionText: w.actionText,
            contactRoute: w.contactRoute,
            displayOrder: w.displayOrder,
          })),
          followUps: currentDetails.followUpRows.map((f) => ({
            id: f.id,
            providerRef: f.providerRef,
            locationText: f.locationText,
            appointmentAt: f.appointmentAt ? f.appointmentAt.toISOString() : null,
            bookingStatus: f.bookingStatus,
            contactInstructions: f.contactInstructions,
            sourceRef: f.sourceRef,
          })),
          diff,
          currentAcknowledgement: currentAck
            ? {
                id: currentAck.id,
                planVersionId: currentAck.planVersionId,
                versionNumber: current.versionNumber,
                status: currentAck.status,
                note: currentAck.note,
                acknowledgedAt: currentAck.acknowledgedAt.toISOString(),
              }
            : null,
          previousAcknowledgement:
            prev && prevAck
              ? {
                  id: prevAck.id,
                  planVersionId: prevAck.planVersionId,
                  versionNumber: prev.versionNumber,
                  status: prevAck.status,
                  note: prevAck.note,
                  acknowledgedAt: prevAck.acknowledgedAt.toISOString(),
                }
              : null,
        };
      },
    );

    if (payload.currentVersion) {
      await this.audit.record({
        facilityId: resolved.facility.id,
        actorId: actor.id,
        actorRole: resolved.accessMode,
        resourceType: 'CARE_PLAN_VERSION',
        resourceId: payload.currentVersion.id,
        action: 'VIEW_CARE_PLAN',
        requestId,
      });
    }

    return payload;
  }

  async exportCarePlanPdf(
    actor: AuthenticatedActor,
    episodeId: string,
    requestId: string,
  ): Promise<{ buffer: Buffer; versionNumber: number; fileName: string }> {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId, 'VIEW_PLAN');
    const planPayload = await this.getEpisodeCarePlan(actor, episodeId, requestId);

    if (!planPayload.hasPublishedPlan || !planPayload.currentVersion) {
      throw new NotFoundException('No confirmed care plan version available to export as PDF.');
    }

    const version = planPayload.currentVersion;
    let includeMedications = true;
    let pdfMeds: CarePlanPdfMedicationItem[] = [];

    try {
      await this.careEpisodes.resolveEpisodeAccess(actor, episodeId, 'VIEW_MEDICATIONS');
      const rows = await this.database.runInTenantTransaction(
        { facilityId: resolved.facility.id, actorId: actor.id },
        async (tx) =>
          tx
            .select()
            .from(medicationStatements)
            .where(eq(medicationStatements.planVersionId, version.id)),
      );
      pdfMeds = rows.map((row) => ({
        name: row.structuredFields.name,
        strength: row.structuredFields.strength,
        dose: row.structuredFields.dose,
        frequency: row.structuredFields.frequency,
        duration: row.structuredFields.duration,
        reconciliationAction: row.reconciliationAction,
        verificationState: row.verificationState,
      }));
    } catch (err) {
      if (err instanceof ForbiddenException) {
        includeMedications = false;
        pdfMeds = [];
      } else {
        throw err;
      }
    }

    const buffer = await this.carePlanPdf.generateCarePlanSummaryPdf({
      facilityName: planPayload.episode.facilityName,
      emergencyPhone: planPayload.episode.emergencyPhone,
      afterHoursRoute: planPayload.episode.afterHoursRoute,
      pathway: planPayload.episode.pathway,
      versionNumber: version.versionNumber,
      verificationState: version.verificationState,
      authorName: version.authorName,
      authorRole: version.authorRole,
      publishedAtIso: version.publishedAt,
      reasonForVisitApproved: version.reasonForVisitApproved,
      instructions: planPayload.instructions.map((item) => ({
        category: item.category,
        approvedText: item.approvedText,
        sourceRef: item.sourceRef,
      })),
      warningSigns: planPayload.warningSigns.map((sign) => ({
        approvedText: sign.approvedText,
        actionText: sign.actionText,
        contactRoute: sign.contactRoute,
      })),
      includeMedications,
      medications: pdfMeds,
      followUps: planPayload.followUps.map((visit) => ({
        providerRef: visit.providerRef,
        locationText: visit.locationText,
        appointmentAt: visit.appointmentAt,
        bookingStatus: visit.bookingStatus,
        contactInstructions: visit.contactInstructions,
      })),
    });

    await this.audit.record({
      facilityId: resolved.facility.id,
      actorId: actor.id,
      actorRole: resolved.accessMode,
      resourceType: 'CARE_PLAN_VERSION',
      resourceId: version.id,
      action: 'EXPORT_CARE_PLAN_PDF',
      requestId,
      metadata: {
        versionNumber: version.versionNumber,
        includeMedications,
      },
    });

    return {
      buffer,
      versionNumber: version.versionNumber,
      fileName: `wellnest-care-plan-v${version.versionNumber}.pdf`,
    };
  }

  async getPlanVersionDiff(actor: AuthenticatedActor, episodeId: string) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId, 'VIEW_PLAN');
    return this.database.runInTenantTransaction(
      { facilityId: resolved.facility.id, actorId: actor.id },
      async (tx) => {
        const [plan] = await tx
          .select()
          .from(carePlans)
          .where(eq(carePlans.episodeId, episodeId))
          .limit(1);

        if (!plan) {
          return { hasDiff: false, currentVersionNumber: null, previousVersionNumber: null, diff: null };
        }

        const published = await tx
          .select()
          .from(carePlanVersions)
          .where(
            and(eq(carePlanVersions.planId, plan.id), isNotNull(carePlanVersions.publishedAt)),
          )
          .orderBy(desc(carePlanVersions.versionNumber))
          .limit(2);

        const current = published[0];
        if (!current) {
          return { hasDiff: false, currentVersionNumber: null, previousVersionNumber: null, diff: null };
        }

        const currentDetails = await this.loadVersionPayload(tx, current.id);
        const prev = published[1] ?? null;
        const prevDetails = prev ? await this.loadVersionPayload(tx, prev.id) : null;

        const diff = computeDetailedPlanDiff(
          prev && prevDetails
            ? {
                reasonForVisitApproved: prev.reasonForVisitApproved,
                instructions: prevDetails.instRows,
                warningSigns: prevDetails.warnRows,
              }
            : null,
          {
            reasonForVisitApproved: current.reasonForVisitApproved,
            instructions: currentDetails.instRows,
            warningSigns: currentDetails.warnRows,
          },
        );

        return {
          hasDiff: true,
          currentVersionNumber: current.versionNumber,
          previousVersionNumber: prev?.versionNumber ?? null,
          diff,
        };
      },
    );
  }

  async acknowledgePlan(
    actor: AuthenticatedActor,
    episodeId: string,
    dto: PatientAcknowledgementDto,
    requestId: string,
  ) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId);
    if (resolved.accessMode !== 'PATIENT') {
      throw new ForbiddenException(
        'Only the patient themselves may sign plan understanding receipts.',
      );
    }

    const ack = await this.database.runInTenantTransaction(
      { facilityId: resolved.facility.id, actorId: actor.id },
      async (tx) => {
        const [plan] = await tx
          .select()
          .from(carePlans)
          .where(eq(carePlans.episodeId, episodeId))
          .limit(1);
        if (!plan) {
          throw new NotFoundException('Care plan not found for this episode.');
        }

        const [version] = await tx
          .select()
          .from(carePlanVersions)
          .where(
            and(
              eq(carePlanVersions.id, dto.planVersionId),
              eq(carePlanVersions.planId, plan.id),
              isNotNull(carePlanVersions.publishedAt),
            ),
          )
          .limit(1);

        if (!version) {
          throw new BadRequestException('Only published care plan versions can be acknowledged.');
        }

        const [inserted] = await tx
          .insert(patientAcknowledgements)
          .values({
            facilityId: resolved.facility.id,
            episodeId,
            planVersionId: dto.planVersionId,
            actorId: actor.id,
            actorRole: 'PATIENT',
            status: dto.status,
            note: dto.note?.trim() || null,
          })
          .returning();

        return inserted!;
      },
    );

    await this.audit.record({
      facilityId: resolved.facility.id,
      actorId: actor.id,
      actorRole: 'PATIENT',
      resourceType: 'PATIENT_ACKNOWLEDGEMENT',
      resourceId: ack.id,
      action: 'ACKNOWLEDGE_CARE_PLAN',
      requestId,
      metadata: { planVersionId: ack.planVersionId, status: ack.status },
    });

    return {
      id: ack.id,
      episodeId: ack.episodeId,
      planVersionId: ack.planVersionId,
      status: ack.status,
      note: ack.note,
      acknowledgedAt: ack.acknowledgedAt.toISOString(),
    };
  }

  async listEpisodePlansForStaff(actor: AuthenticatedActor, episodeId: string) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId);
    const staffMap = await this.getStaffDisplayNames(resolved.facility.id);

    return this.database.runInTenantTransaction(
      { facilityId: resolved.facility.id, actorId: actor.id },
      async (tx) => {
        const [plan] = await tx
          .select()
          .from(carePlans)
          .where(eq(carePlans.episodeId, episodeId))
          .limit(1);

        if (!plan) {
          return { planId: null, versions: [] };
        }

        const versions = await tx
          .select()
          .from(carePlanVersions)
          .where(eq(carePlanVersions.planId, plan.id))
          .orderBy(desc(carePlanVersions.versionNumber));

        const items = [];
        for (const v of versions) {
          const details = await this.loadVersionPayload(tx, v.id);
          const acks = await tx
            .select()
            .from(patientAcknowledgements)
            .where(eq(patientAcknowledgements.planVersionId, v.id))
            .orderBy(desc(patientAcknowledgements.acknowledgedAt));

          items.push({
            id: v.id,
            versionNumber: v.versionNumber,
            reasonForVisitApproved: v.reasonForVisitApproved,
            sourceRef: v.sourceRef,
            language: v.language,
            verificationState: v.verificationState,
            authorName: staffMap.get(v.authorId)?.displayName ?? 'Staff',
            reviewerName: v.reviewerId ? (staffMap.get(v.reviewerId)?.displayName ?? null) : null,
            changeSummary: v.changeSummary,
            publishedAt: v.publishedAt ? v.publishedAt.toISOString() : null,
            createdAt: v.createdAt.toISOString(),
            instructions: details.instRows.map((i) => ({
              id: i.id,
              category: i.category,
              approvedText: i.approvedText,
              sourceRef: i.sourceRef,
              displayOrder: i.displayOrder,
            })),
            warningSigns: details.warnRows.map((w) => ({
              id: w.id,
              approvedText: w.approvedText,
              actionText: w.actionText,
              contactRoute: w.contactRoute,
              displayOrder: w.displayOrder,
            })),
            followUps: details.followUpRows.map((f) => ({
              id: f.id,
              providerRef: f.providerRef,
              locationText: f.locationText,
              appointmentAt: f.appointmentAt ? f.appointmentAt.toISOString() : null,
              bookingStatus: f.bookingStatus,
              contactInstructions: f.contactInstructions,
              sourceRef: f.sourceRef,
            })),
            acknowledgements: acks.map((a) => ({
              id: a.id,
              status: a.status,
              note: a.note,
              acknowledgedAt: a.acknowledgedAt.toISOString(),
            })),
          });
        }

        return { planId: plan.id, versions: items };
      },
    );
  }

  async createOrUpdateDraft(
    actor: AuthenticatedActor,
    episodeId: string,
    dto: CarePlanDraftCreateDto,
    requestId: string,
  ) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId);
    const facilityId = resolved.facility.id;

    const draft = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [existingPlan] = await tx
          .select()
          .from(carePlans)
          .where(eq(carePlans.episodeId, episodeId))
          .limit(1);

        const plan =
          existingPlan ??
          (
            await tx
              .insert(carePlans)
              .values({
                facilityId,
                episodeId,
              })
              .returning()
          )[0]!;

        const versions = await tx
          .select()
          .from(carePlanVersions)
          .where(eq(carePlanVersions.planId, plan.id))
          .orderBy(desc(carePlanVersions.versionNumber));

        const latest = versions[0] ?? null;
        const latestPublished = versions.find((v) => v.publishedAt !== null) ?? null;

        let draftVersionId: string;
        let versionNumber: number;

        if (latest && latest.publishedAt === null) {
          // Update the mutable unpublished draft cleanly
          await tx
            .update(carePlanVersions)
            .set({
              reasonForVisitApproved: dto.reasonForVisitApproved.trim(),
              sourceRef: dto.sourceRef.trim(),
              language: dto.language,
              changeSummary: dto.changeSummary?.trim() || null,
              verificationState: 'IMPORTED_UNVERIFIED',
              authorId: actor.id,
            })
            .where(eq(carePlanVersions.id, latest.id));

          await tx.delete(instructions).where(eq(instructions.planVersionId, latest.id));
          await tx.delete(warningSigns).where(eq(warningSigns.planVersionId, latest.id));
          await tx.delete(followUps).where(eq(followUps.planVersionId, latest.id));

          draftVersionId = latest.id;
          versionNumber = latest.versionNumber;
        } else {
          versionNumber = (latest?.versionNumber ?? 0) + 1;
          const [inserted] = await tx
            .insert(carePlanVersions)
            .values({
              facilityId,
              planId: plan.id,
              versionNumber,
              supersedesVersionId: latestPublished?.id ?? null,
              reasonForVisitApproved: dto.reasonForVisitApproved.trim(),
              sourceRef: dto.sourceRef.trim(),
              language: dto.language,
              verificationState: 'IMPORTED_UNVERIFIED',
              authorId: actor.id,
              changeSummary: dto.changeSummary?.trim() || null,
            })
            .returning();

          draftVersionId = inserted!.id;
        }

        if (dto.instructions.length > 0) {
          await tx.insert(instructions).values(
            dto.instructions.map((item) => ({
              facilityId,
              planVersionId: draftVersionId,
              category: item.category,
              approvedText: item.approvedText.trim(),
              sourceRef: item.sourceRef.trim(),
              verificationState: 'IMPORTED_UNVERIFIED',
              displayOrder: item.displayOrder,
            })),
          );
        }

        if (dto.warningSigns.length > 0) {
          await tx.insert(warningSigns).values(
            dto.warningSigns.map((w) => ({
              facilityId,
              planVersionId: draftVersionId,
              approvedText: w.approvedText.trim(),
              actionText: w.actionText.trim(),
              contactRoute: w.contactRoute.trim(),
              displayOrder: w.displayOrder,
            })),
          );
        }

        if (dto.followUps && dto.followUps.length > 0) {
          await tx.insert(followUps).values(
            dto.followUps.map((f) => ({
              facilityId,
              planVersionId: draftVersionId,
              providerRef: f.providerRef.trim(),
              locationText: f.locationText.trim(),
              appointmentAt: f.appointmentAt ? new Date(f.appointmentAt) : null,
              bookingStatus: f.bookingStatus,
              contactInstructions: f.contactInstructions.trim(),
              sourceRef: f.sourceRef.trim(),
            })),
          );
        }

        return {
          planId: plan.id,
          draftVersionId,
          versionNumber,
          verificationState: 'IMPORTED_UNVERIFIED',
        };
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole ?? 'STAFF',
      resourceType: 'CARE_PLAN_DRAFT',
      resourceId: draft.draftVersionId,
      action: 'SAVE_CARE_PLAN_DRAFT',
      requestId,
    });

    return draft;
  }

  async submitDraftForReview(actor: AuthenticatedActor, draftId: string, requestId: string) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;
    const role = actor.staffRole as StaffRole;

    const updated = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [draft] = await tx
          .select()
          .from(carePlanVersions)
          .where(and(eq(carePlanVersions.id, draftId), eq(carePlanVersions.facilityId, facilityId)))
          .limit(1);

        if (!draft) {
          throw new NotFoundException('Care plan draft not found.');
        }
        if (draft.publishedAt) {
          throw new BadRequestException('Published care plan snapshots cannot be modified.');
        }

        const currentState = draft.verificationState as VerificationState;
        if (!canTransitionPlanVerification(currentState, 'STAFF_REVIEWED', role)) {
          throw new BadRequestException(
            `Cannot submit draft in state ${currentState} for staff review as ${role}.`,
          );
        }

        const [saved] = await tx
          .update(carePlanVersions)
          .set({ verificationState: 'STAFF_REVIEWED', reviewerId: actor.id })
          .where(eq(carePlanVersions.id, draftId))
          .returning();

        return saved!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: role,
      resourceType: 'CARE_PLAN_DRAFT',
      resourceId: draftId,
      action: 'SUBMIT_CARE_PLAN_REVIEW',
      requestId,
    });

    return {
      draftVersionId: updated.id,
      versionNumber: updated.versionNumber,
      verificationState: updated.verificationState,
    };
  }

  async publishDraft(actor: AuthenticatedActor, draftId: string, requestId: string) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;
    const role = actor.staffRole as StaffRole;

    const published = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [draft] = await tx
          .select()
          .from(carePlanVersions)
          .where(and(eq(carePlanVersions.id, draftId), eq(carePlanVersions.facilityId, facilityId)))
          .limit(1);

        if (!draft) {
          throw new NotFoundException('Care plan draft not found.');
        }
        if (draft.publishedAt) {
          throw new BadRequestException('This care plan version has already been published.');
        }

        const currentState = draft.verificationState as VerificationState;
        if (!canTransitionPlanVerification(currentState, 'CLINICIAN_CONFIRMED', role)) {
          throw new ForbiddenException(
            'Only an authorized clinician or pharmacist may sign off and publish care plans.',
          );
        }

        const openDiscrepancies = await tx
          .select()
          .from(medicationDiscrepancies)
          .where(
            and(
              eq(medicationDiscrepancies.planVersionId, draft.id),
              eq(medicationDiscrepancies.resolutionState, 'OPEN'),
            ),
          );

        const readiness = evaluatePlanPublishReadiness({
          verificationState: 'CLINICIAN_CONFIRMED',
          unresolvedDiscrepancyCount: openDiscrepancies.length,
          actorRole: role,
        });

        if (!readiness.allowed) {
          throw new BadRequestException(readiness.reason);
        }

        const [plan] = await tx
          .select()
          .from(carePlans)
          .where(eq(carePlans.id, draft.planId))
          .limit(1);
        if (!plan) {
          throw new NotFoundException('Parent care plan not found.');
        }

        const currentDetails = await this.loadVersionPayload(tx, draft.id);
        let computedSummary = draft.changeSummary;

        if (!computedSummary) {
          const prev = draft.supersedesVersionId
            ? (
                await tx
                  .select()
                  .from(carePlanVersions)
                  .where(eq(carePlanVersions.id, draft.supersedesVersionId))
                  .limit(1)
              )[0] ?? null
            : null;
          const prevDetails = prev ? await this.loadVersionPayload(tx, prev.id) : null;

          computedSummary = computeDetailedPlanDiff(
            prev && prevDetails
              ? {
                  reasonForVisitApproved: prev.reasonForVisitApproved,
                  instructions: prevDetails.instRows,
                  warningSigns: prevDetails.warnRows,
                }
              : null,
            {
              reasonForVisitApproved: draft.reasonForVisitApproved,
              instructions: currentDetails.instRows,
              warningSigns: currentDetails.warnRows,
            },
          ).summaryText;
        }

        const now = new Date();

        await tx
          .update(instructions)
          .set({
            verificationState: 'CLINICIAN_CONFIRMED',
            verifiedBy: actor.id,
            verifiedAt: now,
          })
          .where(eq(instructions.planVersionId, draft.id));

        const [finalized] = await tx
          .update(carePlanVersions)
          .set({
            verificationState: 'CLINICIAN_CONFIRMED',
            reviewerId: actor.id,
            changeSummary: computedSummary,
            publishedAt: now,
          })
          .where(eq(carePlanVersions.id, draft.id))
          .returning();

        await tx
          .update(carePlans)
          .set({ currentVersionId: finalized!.id })
          .where(eq(carePlans.id, plan.id));

        await tx
          .update(careEpisodes)
          .set({ status: 'DISCHARGED_ACTIVE' })
          .where(eq(careEpisodes.id, plan.episodeId));

        return {
          version: finalized!,
          episodeId: plan.episodeId,
        };
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: role,
      resourceType: 'CARE_PLAN_VERSION',
      resourceId: published.version.id,
      action: 'PUBLISH_CARE_PLAN',
      requestId,
      metadata: {
        episodeId: published.episodeId,
        versionNumber: published.version.versionNumber,
      },
    });

    await this.notifications.scheduleSafeReminder({
      templateKey:
        published.version.versionNumber > 1 ? 'CARE_PLAN_UPDATED' : 'CARE_PLAN_PUBLISHED',
      referenceId: published.episodeId,
      facilityId,
    });

    return {
      planVersionId: published.version.id,
      episodeId: published.episodeId,
      versionNumber: published.version.versionNumber,
      verificationState: published.version.verificationState,
      publishedAt: published.version.publishedAt!.toISOString(),
    };
  }
}
