import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { fhirR4BundleIngestSchema, type IntegrationSourceSystem } from '@wellnest/validation';
import { and, desc, eq } from 'drizzle-orm';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { generateOpaqueToken, sha256Hex } from '../../common/security/crypto.util';
import { loadEnv } from '../../config/env';
import { DatabaseService } from '../../database/database.service';
import {
  careEpisodes,
  carePlans,
  carePlanVersions,
  careTeams,
  facilities,
  followUps,
  instructions,
  integrationEvents,
  invitationTokens,
  medicationStatements,
  patientLinks,
  staffUsers,
  warningSigns,
} from '../../database/schema';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import { DocumentsService } from '../documents/documents.service';
import {
  parseFhirR4Bundle,
  verifyHmacWebhookSignature,
} from './fhir-r4.parser';
import type { FhirR4BundleIngestDto, IntegrationConfigUpdateDto } from './integrations.dto';

function maskWebhookSecret(secret: string | undefined): string {
  if (!secret || secret.length < 8) return 'Using environment fallback secret';
  return `whsec_••••${secret.slice(-4)}`;
}

@Injectable()
export class IntegrationsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditLedgerService,
    private readonly documentsService: DocumentsService,
  ) {}

  /**
   * Processes signed incoming EHR / FHIR R4 / ABDM webhooks for a target facility.
   * All imported care plan versions are strictly created as `IMPORTED_UNVERIFIED`
   * with `publishedAt: null` so clinician review remains mandatory.
   */
  async ingestSignedWebhook(params: {
    readonly facilitySlug: string;
    readonly sourceSystem: IntegrationSourceSystem;
    readonly signatureHeader: string | undefined;
    readonly timestampHeader: string | undefined;
    readonly deliveryIdHeader: string | undefined;
    readonly rawBody: Buffer;
    readonly payload: unknown;
    readonly requestId: string;
  }) {
    const [facility] = await this.database.db
      .select()
      .from(facilities)
      .where(eq(facilities.slug, params.facilitySlug.trim().toLowerCase()))
      .limit(1);

    if (!facility) {
      throw new NotFoundException('Unknown facility integration endpoint.');
    }
    if (facility.configuration?.suspended === true) {
      throw new ForbiddenException('Target facility tenant is suspended.');
    }

    const configuredSecret =
      typeof facility.configuration?.webhookSecret === 'string' &&
      facility.configuration.webhookSecret.length >= 16
        ? facility.configuration.webhookSecret
        : loadEnv().INTEGRATION_WEBHOOK_SECRET;

    const signatureValid = verifyHmacWebhookSignature({
      signatureHeader: params.signatureHeader,
      timestampHeader: params.timestampHeader,
      rawBody: params.rawBody,
      secret: configuredSecret,
    });

    if (!signatureValid) {
      throw new UnauthorizedException('Invalid webhook HMAC signature.');
    }

    const parsedInput = fhirR4BundleIngestSchema.safeParse({
      ...(typeof params.payload === 'object' && params.payload !== null ? params.payload : {}),
      sourceSystem: params.sourceSystem,
    });
    if (!parsedInput.success) {
      const msg = parsedInput.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new BadRequestException(`Invalid FHIR R4 integration payload: ${msg}`);
    }

    const dto = parsedInput.data;
    const payloadDigest = sha256Hex(params.rawBody);
    const deliveryId =
      params.deliveryIdHeader?.trim() ||
      dto.deliveryId ||
      dto.bundle.id ||
      `webhook-${payloadDigest.slice(0, 20)}`;

    const staffMember = await this.resolveImportStaffActor(facility.id);

    return this.persistImportedBundle({
      facility,
      staffActor: staffMember,
      sourceSystem: params.sourceSystem,
      deliveryId,
      payloadDigest,
      dto,
      requestId: params.requestId,
    });
  }

  /**
   * Allows authenticated facility clinical staff to import an EHR FHIR R4 / ABDM bundle
   * directly into the discharge queue as an `IMPORTED_UNVERIFIED` staging draft.
   */
  async ingestClinicianBundle(
    actor: AuthenticatedActor,
    dto: FhirR4BundleIngestDto,
    requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context is required.');
    }

    const [facility] = await this.database.db
      .select()
      .from(facilities)
      .where(eq(facilities.id, actor.facilityId))
      .limit(1);

    if (!facility) {
      throw new NotFoundException('Facility not found.');
    }

    const payloadDigest = sha256Hex(JSON.stringify(dto.bundle));
    const deliveryId =
      dto.deliveryId?.trim() ||
      dto.bundle.id ||
      `staff-import-${payloadDigest.slice(0, 20)}`;

    return this.persistImportedBundle({
      facility,
      staffActor: actor,
      sourceSystem: dto.sourceSystem,
      deliveryId,
      payloadDigest,
      dto,
      requestId,
    });
  }

  async listIntegrationEvents(actor: AuthenticatedActor) {
    if (!actor.facilityId) {
      throw new ForbiddenException('Staff facility context is required.');
    }

    const rows = await this.database.runInTenantTransaction(
      { facilityId: actor.facilityId, actorId: actor.id },
      async (tx) =>
        tx
          .select()
          .from(integrationEvents)
          .where(eq(integrationEvents.facilityId, actor.facilityId!))
          .orderBy(desc(integrationEvents.receivedAt))
          .limit(50),
    );

    return {
      events: rows.map((row) => ({
        id: row.id,
        sourceSystem: row.sourceSystem,
        deliveryId: row.deliveryId,
        eventType: row.eventType,
        externalPatientRef: row.externalPatientRef,
        encounterRef: row.encounterRef,
        episodeId: row.episodeId,
        planVersionId: row.planVersionId,
        status: row.status,
        receivedAt: row.receivedAt.toISOString(),
      })),
    };
  }

  async getIntegrationConfig(actor: AuthenticatedActor) {
    if (!actor.facilityId) {
      throw new ForbiddenException('Facility context is required.');
    }

    const [facility] = await this.database.db
      .select()
      .from(facilities)
      .where(eq(facilities.id, actor.facilityId))
      .limit(1);

    if (!facility) {
      throw new NotFoundException('Facility not found.');
    }

    const config = facility.configuration ?? {};
    const customSecret = typeof config.webhookSecret === 'string' ? config.webhookSecret : undefined;

    return {
      facilitySlug: facility.slug,
      webhookPath: `/v1/integrations/webhooks/${facility.slug}/FHIR_R4`,
      abdmWebhookPath: `/v1/integrations/webhooks/${facility.slug}/ABDM_HIP`,
      webhookSecretPreview: maskWebhookSecret(customSecret),
      fhirEndpointUrl:
        typeof config.fhirEndpointUrl === 'string' ? config.fhirEndpointUrl : null,
      abdmHipId: typeof config.abdmHipId === 'string' ? config.abdmHipId : null,
      autoIssueInvite: config.autoIssueInvite === true,
    };
  }

  async rotateWebhookSecret(actor: AuthenticatedActor, requestId: string) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context is required.');
    }

    const [facility] = await this.database.db
      .select()
      .from(facilities)
      .where(eq(facilities.id, actor.facilityId))
      .limit(1);

    if (!facility) {
      throw new NotFoundException('Facility not found.');
    }

    const newSecret = `whsec_${generateOpaqueToken(24)}`;
    const nextConfig: Record<string, unknown> = {
      ...facility.configuration,
      webhookSecret: newSecret,
      webhookSecretRotatedAt: new Date().toISOString(),
    };

    await this.database.db
      .update(facilities)
      .set({ configuration: nextConfig, updatedAt: new Date() })
      .where(eq(facilities.id, facility.id));

    await this.audit.record({
      facilityId: facility.id,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'INTEGRATION_CONFIG',
      resourceId: facility.id,
      action: 'ROTATE_WEBHOOK_SECRET',
      requestId,
    });

    return {
      facilitySlug: facility.slug,
      webhookSecret: newSecret,
      webhookSecretPreview: maskWebhookSecret(newSecret),
    };
  }

  async updateIntegrationConfig(
    actor: AuthenticatedActor,
    dto: IntegrationConfigUpdateDto,
    requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context is required.');
    }

    const [facility] = await this.database.db
      .select()
      .from(facilities)
      .where(eq(facilities.id, actor.facilityId))
      .limit(1);

    if (!facility) {
      throw new NotFoundException('Facility not found.');
    }

    const nextConfig: Record<string, unknown> = {
      ...facility.configuration,
      ...(dto.fhirEndpointUrl !== undefined ? { fhirEndpointUrl: dto.fhirEndpointUrl } : {}),
      ...(dto.abdmHipId !== undefined ? { abdmHipId: dto.abdmHipId } : {}),
      ...(dto.autoIssueInvite !== undefined ? { autoIssueInvite: dto.autoIssueInvite } : {}),
    };

    await this.database.db
      .update(facilities)
      .set({ configuration: nextConfig, updatedAt: new Date() })
      .where(eq(facilities.id, facility.id));

    await this.audit.record({
      facilityId: facility.id,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'INTEGRATION_CONFIG',
      resourceId: facility.id,
      action: 'UPDATE_INTEGRATION_CONFIG',
      requestId,
    });

    return this.getIntegrationConfig(actor);
  }

  private async resolveImportStaffActor(facilityId: string): Promise<AuthenticatedActor> {
    const staffRows = await this.database.db
      .select()
      .from(staffUsers)
      .where(and(eq(staffUsers.facilityId, facilityId), eq(staffUsers.status, 'ACTIVE')));

    const chosen =
      staffRows.find((s) => s.role === 'CLINICIAN') ??
      staffRows.find((s) => s.role === 'FACILITY_ADMIN') ??
      staffRows[0];

    if (!chosen) {
      throw new BadRequestException(
        'Target facility requires at least one active clinical staff member before ingesting EHR bundles.',
      );
    }

    return {
      id: chosen.id,
      sessionId: 'integration-webhook',
      kind: 'STAFF',
      facilityId: chosen.facilityId,
      staffRole: chosen.role as AuthenticatedActor['staffRole'],
      mfaVerified: true,
    };
  }

  private async persistImportedBundle(params: {
    readonly facility: typeof facilities.$inferSelect;
    readonly staffActor: AuthenticatedActor;
    readonly sourceSystem: IntegrationSourceSystem;
    readonly deliveryId: string;
    readonly payloadDigest: string;
    readonly dto: FhirR4BundleIngestDto;
    readonly requestId: string;
  }) {
    const parsed = parseFhirR4Bundle(params.dto.bundle, {
      pathway: params.dto.pathway,
      facilityEmergencyPhone: params.facility.emergencyPhone,
    });

    const outcome = await this.database.runInTenantTransaction(
      { facilityId: params.facility.id, actorId: params.staffActor.id },
      async (tx) => {
        const [existingEvent] = await tx
          .select()
          .from(integrationEvents)
          .where(
            and(
              eq(integrationEvents.facilityId, params.facility.id),
              eq(integrationEvents.sourceSystem, params.sourceSystem),
              eq(integrationEvents.deliveryId, params.deliveryId),
            ),
          )
          .limit(1);

        if (existingEvent) {
          return {
            duplicate: true as const,
            eventId: existingEvent.id,
            episodeId: existingEvent.episodeId,
            planVersionId: existingEvent.planVersionId,
            externalPatientRef: existingEvent.externalPatientRef ?? parsed.externalPatientRef,
            encounterRef: existingEvent.encounterRef ?? parsed.encounterRef,
            inviteCode: null,
          };
        }

        const [existingLink] = await tx
          .select()
          .from(patientLinks)
          .where(
            and(
              eq(patientLinks.facilityId, params.facility.id),
              eq(patientLinks.externalPatientRef, parsed.externalPatientRef),
            ),
          )
          .limit(1);

        const patientLink =
          existingLink ??
          (
            await tx
              .insert(patientLinks)
              .values({
                facilityId: params.facility.id,
                externalPatientRef: parsed.externalPatientRef,
                abhaAddressHash: parsed.abhaAddressHash,
                verificationState: 'UNVERIFIED',
              })
              .returning()
          )[0]!;

        if (existingLink && parsed.abhaAddressHash && !existingLink.abhaAddressHash) {
          await tx
            .update(patientLinks)
            .set({ abhaAddressHash: parsed.abhaAddressHash })
            .where(eq(patientLinks.id, existingLink.id));
        }

        const [existingEpisode] = await tx
          .select()
          .from(careEpisodes)
          .where(
            and(
              eq(careEpisodes.facilityId, params.facility.id),
              eq(careEpisodes.patientLinkId, patientLink.id),
              eq(careEpisodes.encounterRef, parsed.encounterRef),
            ),
          )
          .limit(1);

        let episode = existingEpisode;
        if (!episode) {
          const [team] = await tx
            .select()
            .from(careTeams)
            .where(eq(careTeams.facilityId, params.facility.id))
            .limit(1);

          episode = (
            await tx
              .insert(careEpisodes)
              .values({
                facilityId: params.facility.id,
                patientLinkId: patientLink.id,
                encounterRef: parsed.encounterRef,
                pathway: parsed.pathway,
                responsibleTeamId: team?.id ?? null,
                assignedStaffId: params.staffActor.id,
                status: 'READY_FOR_DISCHARGE',
              })
              .returning()
          )[0]!;
        }

        let inviteCode: string | null = null;
        const shouldIssueInvite =
          params.dto.issueInvite || params.facility.configuration?.autoIssueInvite === true;
        const dobForInvite = params.dto.verificationDob ?? parsed.parsedBirthDate;
        if (shouldIssueInvite && dobForInvite) {
          inviteCode = `WN-${generateOpaqueToken(4).toUpperCase().slice(0, 6)}`;
          await tx.insert(invitationTokens).values({
            facilityId: params.facility.id,
            episodeId: episode.id,
            targetRole: 'PATIENT',
            tokenHash: sha256Hex(inviteCode),
            verificationHash: sha256Hex(dobForInvite),
            pathway: parsed.pathway,
            expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          });
        }

        const [existingPlan] = await tx
          .select()
          .from(carePlans)
          .where(eq(carePlans.episodeId, episode.id))
          .limit(1);

        const plan =
          existingPlan ??
          (
            await tx
              .insert(carePlans)
              .values({
                facilityId: params.facility.id,
                episodeId: episode.id,
              })
              .returning()
          )[0]!;

        const priorVersions = await tx
          .select()
          .from(carePlanVersions)
          .where(eq(carePlanVersions.planId, plan.id))
          .orderBy(desc(carePlanVersions.versionNumber));

        const latestVersion = priorVersions[0] ?? null;
        const latestPublished = priorVersions.find((v) => v.publishedAt !== null) ?? null;
        const nextVersionNumber = (latestVersion?.versionNumber ?? 0) + 1;

        const [createdVersion] = await tx
          .insert(carePlanVersions)
          .values({
            facilityId: params.facility.id,
            planId: plan.id,
            versionNumber: nextVersionNumber,
            supersedesVersionId: latestPublished?.id ?? null,
            reasonForVisitApproved: parsed.reasonForVisitApproved,
            sourceRef: parsed.sourceRef,
            language: 'en',
            verificationState: 'IMPORTED_UNVERIFIED',
            authorId: params.staffActor.id,
            changeSummary: `Imported via ${params.sourceSystem} awaiting clinician review.`,
          })
          .returning();

        await tx.insert(instructions).values(
          parsed.instructions.map((item) => ({
            facilityId: params.facility.id,
            planVersionId: createdVersion!.id,
            category: item.category,
            approvedText: item.approvedText,
            sourceRef: item.sourceRef,
            verificationState: 'IMPORTED_UNVERIFIED',
            displayOrder: item.displayOrder,
          })),
        );

        await tx.insert(warningSigns).values(
          parsed.warningSigns.map((w) => ({
            facilityId: params.facility.id,
            planVersionId: createdVersion!.id,
            approvedText: w.approvedText,
            actionText: w.actionText,
            contactRoute: w.contactRoute,
            displayOrder: w.displayOrder,
          })),
        );

        if (parsed.followUps.length > 0) {
          await tx.insert(followUps).values(
            parsed.followUps.map((f) => ({
              facilityId: params.facility.id,
              planVersionId: createdVersion!.id,
              providerRef: f.providerRef,
              locationText: f.locationText,
              appointmentAt: f.appointmentAt ? new Date(f.appointmentAt) : null,
              bookingStatus: f.bookingStatus,
              contactInstructions: f.contactInstructions,
              sourceRef: f.sourceRef,
            })),
          );
        }

        if (parsed.medications.length > 0) {
          await tx.insert(medicationStatements).values(
            parsed.medications.map((m) => ({
              facilityId: params.facility.id,
              planVersionId: createdVersion!.id,
              listBucket: m.listBucket,
              reconciliationAction: null,
              rawSourceText: m.rawSourceText,
              structuredFields: m.structuredFields,
              verificationState: 'UNVERIFIED',
            })),
          );
        }

        const [eventRow] = await tx
          .insert(integrationEvents)
          .values({
            facilityId: params.facility.id,
            sourceSystem: params.sourceSystem,
            deliveryId: params.deliveryId,
            eventType: params.dto.bundle.type,
            externalPatientRef: parsed.externalPatientRef,
            encounterRef: parsed.encounterRef,
            episodeId: episode.id,
            planVersionId: createdVersion!.id,
            status: 'PROCESSED',
            payloadDigest: params.payloadDigest,
            summary: {
              instructionsCount: parsed.instructions.length,
              warningSignsCount: parsed.warningSigns.length,
              followUpsCount: parsed.followUps.length,
              medicationsCount: parsed.medications.length,
            },
          })
          .returning();

        return {
          duplicate: false as const,
          eventId: eventRow!.id,
          episodeId: episode.id,
          planVersionId: createdVersion!.id,
          externalPatientRef: parsed.externalPatientRef,
          encounterRef: parsed.encounterRef,
          inviteCode,
        };
      },
    );

    if (outcome.duplicate) {
      return {
        status: 'DUPLICATE_IGNORED' as const,
        eventId: outcome.eventId,
        episodeId: outcome.episodeId,
        planVersionId: outcome.planVersionId,
        verificationState: 'IMPORTED_UNVERIFIED' as const,
        externalPatientRef: outcome.externalPatientRef,
        encounterRef: outcome.encounterRef,
        inviteCode: null,
      };
    }

    await this.documentsService
      .registerEpisodeDocument(
        params.staffActor,
        outcome.episodeId!,
        {
          title: parsed.sourceDocumentTitle,
          mimeType: 'text/plain',
          contentText: parsed.sourceDocumentText,
        },
        params.requestId,
      )
      .catch(() => undefined);

    await this.audit.record({
      facilityId: params.facility.id,
      actorId: params.staffActor.id,
      actorRole: params.staffActor.staffRole ?? 'SYSTEM',
      resourceType: 'INTEGRATION_EVENT',
      resourceId: outcome.eventId,
      action: 'INGEST_EHR_BUNDLE',
      requestId: params.requestId,
      metadata: {
        sourceSystem: params.sourceSystem,
        deliveryId: params.deliveryId,
        episodeId: outcome.episodeId,
        planVersionId: outcome.planVersionId,
      },
    });

    return {
      status: 'PROCESSED' as const,
      eventId: outcome.eventId,
      episodeId: outcome.episodeId,
      planVersionId: outcome.planVersionId,
      verificationState: 'IMPORTED_UNVERIFIED' as const,
      externalPatientRef: outcome.externalPatientRef,
      encounterRef: outcome.encounterRef,
      inviteCode: outcome.inviteCode,
    };
  }
}
