import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, ilike, isNull, or } from 'drizzle-orm';
import { hasCaregiverScope, type CaregiverScope, type EpisodeStatus } from '@wellnest/validation';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { generateOpaqueToken, sha256Hex } from '../../common/security/crypto.util';
import { DatabaseService } from '../../database/database.service';
import {
  careEpisodes,
  carePlans,
  carePlanVersions,
  careTeams,
  caregiverGrants,
  facilities,
  invitationTokens,
  medicationDiscrepancies,
  patientAcknowledgements,
  patientLinks,
  questions,
  staffUsers,
  users,
} from '../../database/schema';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import type { ClinicianEpisodeCreateDto, IdentityGateConfirmDto } from './care-episodes.dto';

export interface ResolvedEpisodeAccess {
  readonly episode: typeof careEpisodes.$inferSelect;
  readonly facility: typeof facilities.$inferSelect;
  readonly patientLink: typeof patientLinks.$inferSelect;
  readonly accessMode: 'STAFF' | 'PATIENT' | 'CAREGIVER';
  readonly caregiverGrantId?: string;
}

@Injectable()
export class CareEpisodesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditLedgerService,
  ) {}

  /**
   * Authoritative ABAC + tenant isolation resolver shared across all episode-scoped
   * clinical modules. Verifies facility tenancy for staff, ownership for patients, or
   * active non-expired/non-revoked grant scope for caregivers.
   */
  async resolveEpisodeAccess(
    actor: AuthenticatedActor,
    episodeId: string,
    requiredCaregiverScope?: CaregiverScope,
  ): Promise<ResolvedEpisodeAccess> {
    if (actor.kind === 'STAFF') {
      if (!actor.facilityId) {
        throw new ForbiddenException('Staff facility context is required.');
      }
      return this.resolveForStaff(actor.facilityId, actor.id, episodeId);
    }

    const owned = await this.tryResolveAsPatientOwner(actor.id, episodeId);
    if (owned) return owned;

    const granted = await this.tryResolveAsCaregiver(actor.id, episodeId, requiredCaregiverScope);
    if (granted) return granted;

    throw new ForbiddenException('You do not have access to this care episode.');
  }

  private async resolveForStaff(
    facilityId: string,
    staffId: string,
    episodeId: string,
  ): Promise<ResolvedEpisodeAccess> {
    return this.database.runInTenantTransaction({ facilityId, actorId: staffId }, async (tx) => {
      const [row] = await tx
        .select({
          episode: careEpisodes,
          facility: facilities,
          patientLink: patientLinks,
        })
        .from(careEpisodes)
        .innerJoin(facilities, eq(careEpisodes.facilityId, facilities.id))
        .innerJoin(patientLinks, eq(careEpisodes.patientLinkId, patientLinks.id))
        .where(and(eq(careEpisodes.id, episodeId), eq(careEpisodes.facilityId, facilityId)))
        .limit(1);

      if (!row) {
        throw new NotFoundException('Care episode not found in your facility.');
      }

      return {
        episode: row.episode,
        facility: row.facility,
        patientLink: row.patientLink,
        accessMode: 'STAFF',
      };
    });
  }

  private async tryResolveAsPatientOwner(
    userId: string,
    episodeId: string,
  ): Promise<ResolvedEpisodeAccess | null> {
    const ownedLinks = await this.database.db
      .select({
        patientLink: patientLinks,
        facility: facilities,
      })
      .from(patientLinks)
      .innerJoin(facilities, eq(patientLinks.facilityId, facilities.id))
      .where(eq(patientLinks.userId, userId));

    for (const linkRow of ownedLinks) {
      const episode = await this.database.runInTenantTransaction(
        { facilityId: linkRow.facility.id, actorId: userId },
        async (tx) => {
          const [ep] = await tx
            .select()
            .from(careEpisodes)
            .where(
              and(
                eq(careEpisodes.id, episodeId),
                eq(careEpisodes.patientLinkId, linkRow.patientLink.id),
              ),
            )
            .limit(1);
          return ep ?? null;
        },
      );

      if (episode) {
        return {
          episode,
          facility: linkRow.facility,
          patientLink: linkRow.patientLink,
          accessMode: 'PATIENT',
        };
      }
    }

    return null;
  }

  private async findMatchingGrantsForUser(userId: string) {
    const [userRow] = await this.database.db
      .select({ id: users.id, email: users.email, phone: users.phone })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!userRow) return [];

    const matchConditions = [eq(caregiverGrants.caregiverUserId, userId)];
    if (userRow.email) {
      matchConditions.push(eq(caregiverGrants.caregiverContact, userRow.email.toLowerCase()));
    }
    if (userRow.phone) {
      matchConditions.push(eq(caregiverGrants.caregiverContact, userRow.phone.toLowerCase()));
    }

    return this.database.db
      .select()
      .from(caregiverGrants)
      .where(and(isNull(caregiverGrants.revokedAt), or(...matchConditions)));
  }

  private async tryResolveAsCaregiver(
    userId: string,
    episodeId: string,
    requiredScope?: CaregiverScope,
  ): Promise<ResolvedEpisodeAccess | null> {
    const grants = await this.findMatchingGrantsForUser(userId);
    const now = new Date();
    let deniedReason: string | null = null;

    for (const grant of grants) {
      if (!grant.facilityId || !grant.patientLinkId) continue;

      const resolved = await this.database.runInTenantTransaction(
        { facilityId: grant.facilityId, actorId: userId },
        async (tx) => {
          const [row] = await tx
            .select({
              episode: careEpisodes,
              facility: facilities,
              patientLink: patientLinks,
            })
            .from(careEpisodes)
            .innerJoin(facilities, eq(careEpisodes.facilityId, facilities.id))
            .innerJoin(patientLinks, eq(careEpisodes.patientLinkId, patientLinks.id))
            .where(
              and(
                eq(careEpisodes.id, episodeId),
                eq(careEpisodes.patientLinkId, grant.patientLinkId!),
              ),
            )
            .limit(1);
          return row ?? null;
        },
      );

      if (!resolved) continue;

      if (!grant.caregiverUserId) {
        await this.database.db
          .update(caregiverGrants)
          .set({ caregiverUserId: userId })
          .where(eq(caregiverGrants.id, grant.id));
      }

      const policySubject = {
        scopes: grant.scopes as CaregiverScope[],
        expiresAt: grant.expiresAt,
        revokedAt: grant.revokedAt,
        episodeStatus: resolved.episode.status as EpisodeStatus,
      };

      const scopeOk = requiredScope
        ? hasCaregiverScope(policySubject, requiredScope, now)
        : !grant.revokedAt &&
          (!grant.expiresAt || grant.expiresAt.getTime() > now.getTime()) &&
          resolved.episode.status !== 'CLOSED' &&
          resolved.episode.status !== 'CANCELLED';

      if (!scopeOk) {
        deniedReason = requiredScope
          ? `Caregiver permission "${requiredScope}" is excluded or expired for this episode.`
          : 'Caregiver access grant is expired or inactive.';
        continue;
      }

      return {
        episode: resolved.episode,
        facility: resolved.facility,
        patientLink: resolved.patientLink,
        accessMode: 'CAREGIVER',
        caregiverGrantId: grant.id,
      };
    }

    if (deniedReason) {
      throw new ForbiddenException(deniedReason);
    }

    return null;
  }

  async listSharedEpisodesForCaregiver(userId: string) {
    const grants = await this.findMatchingGrantsForUser(userId);
    const now = new Date();
    const shared: Array<{
      episodeId: string;
      facilityName: string;
      pathway: string;
      status: string;
      grantedScopes: string[];
      expiresAt: string | null;
      emergencyPhone: string;
    }> = [];

    for (const grant of grants) {
      if (!grant.facilityId || !grant.patientLinkId) continue;
      if (grant.revokedAt || (grant.expiresAt && grant.expiresAt.getTime() <= now.getTime())) {
        continue;
      }

      const rows = await this.database.runInTenantTransaction(
        { facilityId: grant.facilityId, actorId: userId },
        async (tx) =>
          tx
            .select({
              episode: careEpisodes,
              facility: facilities,
            })
            .from(careEpisodes)
            .innerJoin(facilities, eq(careEpisodes.facilityId, facilities.id))
            .where(eq(careEpisodes.patientLinkId, grant.patientLinkId!)),
      );

      for (const r of rows) {
        if (r.episode.status === 'CLOSED' || r.episode.status === 'CANCELLED') continue;
        shared.push({
          episodeId: r.episode.id,
          facilityName: r.facility.name,
          pathway: r.episode.pathway,
          status: r.episode.status,
          grantedScopes: grant.scopes,
          expiresAt: grant.expiresAt ? grant.expiresAt.toISOString() : null,
          emergencyPhone: r.facility.emergencyPhone,
        });
      }
    }

    return { sharedEpisodes: shared };
  }

  async getEpisodeOverview(actor: AuthenticatedActor, episodeId: string) {
    const resolved = await this.resolveEpisodeAccess(actor, episodeId);
    const [team] = resolved.episode.responsibleTeamId
      ? await this.database.db
          .select()
          .from(careTeams)
          .where(eq(careTeams.id, resolved.episode.responsibleTeamId))
          .limit(1)
      : [];

    const [leadClinician] = await this.database.db
      .select({ displayName: staffUsers.displayName, role: staffUsers.role })
      .from(staffUsers)
      .where(eq(staffUsers.facilityId, resolved.facility.id))
      .limit(1);

    return {
      episodeId: resolved.episode.id,
      facilityId: resolved.facility.id,
      facilityName: resolved.facility.name,
      emergencyPhone: resolved.facility.emergencyPhone,
      afterHoursRoute: resolved.facility.afterHoursRoute,
      encounterRef: resolved.episode.encounterRef,
      pathway: resolved.episode.pathway,
      status: resolved.episode.status,
      startedAt: resolved.episode.startedAt.toISOString(),
      closedAt: resolved.episode.closedAt ? resolved.episode.closedAt.toISOString() : null,
      accessMode: resolved.accessMode,
      careTeamName: team?.name ?? 'Discharge & Recovery Care Team',
      leadClinicianName: leadClinician?.displayName ?? 'Attending Care Team',
    };
  }

  async getFacilityDirectory(actor: AuthenticatedActor) {
    if (!actor.facilityId) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;

    const [facility] = await this.database.db
      .select({
        id: facilities.id,
        name: facilities.name,
        slug: facilities.slug,
        emergencyPhone: facilities.emergencyPhone,
        afterHoursRoute: facilities.afterHoursRoute,
      })
      .from(facilities)
      .where(eq(facilities.id, facilityId))
      .limit(1);

    if (!facility) {
      throw new NotFoundException('Facility not found.');
    }

    const teams = await this.database.db
      .select({
        id: careTeams.id,
        name: careTeams.name,
        pathway: careTeams.pathway,
        escalationEmail: careTeams.escalationEmail,
      })
      .from(careTeams)
      .where(eq(careTeams.facilityId, facilityId))
      .orderBy(asc(careTeams.name));

    const staff = await this.database.db
      .select({
        id: staffUsers.id,
        displayName: staffUsers.displayName,
        role: staffUsers.role,
        email: staffUsers.email,
        status: staffUsers.status,
      })
      .from(staffUsers)
      .where(and(eq(staffUsers.facilityId, facilityId), eq(staffUsers.status, 'ACTIVE')))
      .orderBy(asc(staffUsers.displayName));

    return {
      facility,
      careTeams: teams,
      staffMembers: staff,
    };
  }

  async listFacilityEpisodes(actor: AuthenticatedActor) {
    if (!actor.facilityId) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;

    const staffRows = await this.database.db
      .select({ id: staffUsers.id, displayName: staffUsers.displayName })
      .from(staffUsers)
      .where(eq(staffUsers.facilityId, facilityId));
    const staffNameMap = new Map(staffRows.map((s) => [s.id, s.displayName]));

    const teamRows = await this.database.db
      .select({ id: careTeams.id, name: careTeams.name })
      .from(careTeams)
      .where(eq(careTeams.facilityId, facilityId));
    const teamNameMap = new Map(teamRows.map((t) => [t.id, t.name]));

    return this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const rows = await tx
          .select({
            episode: careEpisodes,
            patientLink: patientLinks,
            plan: carePlans,
          })
          .from(careEpisodes)
          .innerJoin(patientLinks, eq(careEpisodes.patientLinkId, patientLinks.id))
          .leftJoin(carePlans, eq(carePlans.episodeId, careEpisodes.id))
          .where(eq(careEpisodes.facilityId, facilityId))
          .orderBy(desc(careEpisodes.startedAt));

        const facilityQuestions = await tx
          .select()
          .from(questions)
          .where(eq(questions.facilityId, facilityId))
          .orderBy(asc(questions.responseDueAt));

        const items = [];
        for (const row of rows) {
          const versions = row.plan
            ? await tx
                .select()
                .from(carePlanVersions)
                .where(eq(carePlanVersions.planId, row.plan.id))
                .orderBy(desc(carePlanVersions.versionNumber))
            : [];

          const latestVersion = versions[0] ?? null;
          const publishedVersion = versions.find((v) => v.publishedAt !== null) ?? null;

          const latestAck = publishedVersion
            ? (
                await tx
                  .select()
                  .from(patientAcknowledgements)
                  .where(eq(patientAcknowledgements.planVersionId, publishedVersion.id))
                  .orderBy(desc(patientAcknowledgements.acknowledgedAt))
                  .limit(1)
              )[0] ?? null
            : null;

          const openDiscrepancies = latestVersion
            ? (
                await tx
                  .select()
                  .from(medicationDiscrepancies)
                  .where(
                    and(
                      eq(medicationDiscrepancies.planVersionId, latestVersion.id),
                      eq(medicationDiscrepancies.resolutionState, 'OPEN'),
                    ),
                  )
              ).length
            : 0;

          const openEpisodeQuestions = facilityQuestions.filter(
            (q) =>
              q.episodeId === row.episode.id &&
              (q.status === 'OPEN' || q.status === 'ASSIGNED' || q.status === 'ESCALATED'),
          );

          const assigneeId = row.episode.assignedStaffId ?? latestVersion?.authorId ?? null;

          items.push({
            episodeId: row.episode.id,
            externalPatientRef: row.patientLink.externalPatientRef,
            identityVerificationState: row.patientLink.verificationState,
            encounterRef: row.episode.encounterRef,
            pathway: row.episode.pathway,
            status: row.episode.status,
            careTeamName: row.episode.responsibleTeamId
              ? (teamNameMap.get(row.episode.responsibleTeamId) ?? null)
              : null,
            assignedStaffId: assigneeId,
            assignedStaffName: assigneeId ? (staffNameMap.get(assigneeId) ?? null) : null,
            patientLinked: row.patientLink.userId !== null,
            startedAt: row.episode.startedAt.toISOString(),
            latestVersionId: latestVersion?.id ?? null,
            latestVersionNumber: latestVersion?.versionNumber ?? null,
            latestVerificationState: latestVersion?.verificationState ?? null,
            latestDraftPendingPublish: latestVersion ? latestVersion.publishedAt === null : false,
            publishedVersionNumber: publishedVersion?.versionNumber ?? null,
            publishedAt: publishedVersion?.publishedAt
              ? publishedVersion.publishedAt.toISOString()
              : null,
            acknowledgementStatus: latestAck?.status ?? null,
            acknowledgedAt: latestAck?.acknowledgedAt
              ? latestAck.acknowledgedAt.toISOString()
              : null,
            openDiscrepancies,
            openQuestionsCount: openEpisodeQuestions.length,
            earliestQuestionDueAt: openEpisodeQuestions[0]
              ? openEpisodeQuestions[0].responseDueAt.toISOString()
              : null,
          });
        }

        return { episodes: items };
      },
    );
  }

  async searchPatients(actor: AuthenticatedActor, query: string) {
    if (!actor.facilityId) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const pattern = `%${query.trim()}%`;

    return this.database.runInTenantTransaction(
      { facilityId: actor.facilityId, actorId: actor.id },
      async (tx) => {
        const matches = await tx
          .select({
            episodeId: careEpisodes.id,
            externalPatientRef: patientLinks.externalPatientRef,
            encounterRef: careEpisodes.encounterRef,
            pathway: careEpisodes.pathway,
            status: careEpisodes.status,
            startedAt: careEpisodes.startedAt,
          })
          .from(careEpisodes)
          .innerJoin(patientLinks, eq(careEpisodes.patientLinkId, patientLinks.id))
          .where(
            and(
              eq(careEpisodes.facilityId, actor.facilityId!),
              or(
                ilike(patientLinks.externalPatientRef, pattern),
                ilike(careEpisodes.encounterRef, pattern),
                ilike(careEpisodes.pathway, pattern),
              ),
            ),
          )
          .orderBy(desc(careEpisodes.startedAt))
          .limit(25);

        return {
          results: matches.map((m) => ({
            ...m,
            startedAt: m.startedAt.toISOString(),
          })),
        };
      },
    );
  }

  async createEpisode(
    actor: AuthenticatedActor,
    dto: ClinicianEpisodeCreateDto,
    requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context is required.');
    }
    const facilityId = actor.facilityId;

    const created = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [existingLink] = await tx
          .select()
          .from(patientLinks)
          .where(
            and(
              eq(patientLinks.facilityId, facilityId),
              eq(patientLinks.externalPatientRef, dto.externalPatientRef.trim()),
            ),
          )
          .limit(1);

        const patientLink =
          existingLink ??
          (
            await tx
              .insert(patientLinks)
              .values({
                facilityId,
                externalPatientRef: dto.externalPatientRef.trim(),
                verificationState: 'UNVERIFIED',
              })
              .returning()
          )[0]!;

        const [team] = await tx
          .select()
          .from(careTeams)
          .where(eq(careTeams.facilityId, facilityId))
          .limit(1);

        const [episode] = await tx
          .insert(careEpisodes)
          .values({
            facilityId,
            patientLinkId: patientLink.id,
            encounterRef: dto.encounterRef.trim(),
            pathway: dto.pathway.trim(),
            responsibleTeamId: team?.id ?? null,
            assignedStaffId: actor.id,
            status: 'READY_FOR_DISCHARGE',
          })
          .returning();

        let inviteCode: string | null = null;
        if (dto.issueInvite) {
          inviteCode = `WN-${generateOpaqueToken(4).toUpperCase().slice(0, 6)}`;
          await tx.insert(invitationTokens).values({
            facilityId,
            episodeId: episode!.id,
            targetRole: 'PATIENT',
            tokenHash: sha256Hex(inviteCode),
            verificationHash: sha256Hex(dto.verificationDob),
            pathway: dto.pathway.trim(),
            expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          });
        }

        return {
          episodeId: episode!.id,
          patientLinkId: patientLink.id,
          encounterRef: episode!.encounterRef,
          pathway: episode!.pathway,
          status: episode!.status,
          inviteCode,
        };
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'CARE_EPISODE',
      resourceId: created.episodeId,
      action: 'CREATE_CARE_EPISODE',
      requestId,
    });

    return created;
  }

  async confirmIdentityGate(
    actor: AuthenticatedActor,
    episodeId: string,
    dto: IdentityGateConfirmDto,
    requestId: string,
  ) {
    const resolved = await this.resolveEpisodeAccess(actor, episodeId);
    const facilityId = resolved.facility.id;
    const submittedRef = dto.confirmedIdentifier.trim().toLowerCase();
    const matchesRef =
      resolved.patientLink.externalPatientRef.trim().toLowerCase() === submittedRef ||
      resolved.episode.encounterRef.trim().toLowerCase() === submittedRef;

    if (!matchesRef) {
      await this.audit.record({
        facilityId,
        actorId: actor.id,
        actorRole: actor.staffRole ?? actor.kind,
        resourceType: 'PATIENT_LINK',
        resourceId: resolved.patientLink.id,
        action: 'IDENTITY_GATE_MISMATCH',
        requestId,
        metadata: { episodeId, reason: 'identifier_mismatch' },
      });
      throw new BadRequestException(
        'Identifier does not match source MRN or encounter reference on this discharge.',
      );
    }

    if (dto.verificationDob) {
      const dobHash = sha256Hex(dto.verificationDob);
      const invites = await this.database.runInTenantTransaction(
        { facilityId, actorId: actor.id },
        async (tx) =>
          tx
            .select({ verificationHash: invitationTokens.verificationHash })
            .from(invitationTokens)
            .where(eq(invitationTokens.episodeId, episodeId)),
      );
      if (invites.length > 0 && !invites.some((i) => i.verificationHash === dobHash)) {
        await this.audit.record({
          facilityId,
          actorId: actor.id,
          actorRole: actor.staffRole ?? actor.kind,
          resourceType: 'PATIENT_LINK',
          resourceId: resolved.patientLink.id,
          action: 'IDENTITY_GATE_MISMATCH',
          requestId,
          metadata: { episodeId, reason: 'dob_mismatch' },
        });
        throw new BadRequestException(
          'Date of birth does not match the issuing hospital invitation record.',
        );
      }
    }

    const verifiedAt = new Date();
    await this.database.runInTenantTransaction({ facilityId, actorId: actor.id }, async (tx) => {
      await tx
        .update(patientLinks)
        .set({ verificationState: 'VERIFIED' })
        .where(eq(patientLinks.id, resolved.patientLink.id));
    });

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole ?? actor.kind,
      resourceType: 'PATIENT_LINK',
      resourceId: resolved.patientLink.id,
      action: 'CONFIRM_PATIENT_IDENTITY_GATE',
      requestId,
      metadata: {
        episodeId,
        encounterRef: resolved.episode.encounterRef,
        matchedDob: Boolean(dto.verificationDob),
      },
    });

    return {
      episodeId,
      verificationState: 'VERIFIED',
      verifiedAt: verifiedAt.toISOString(),
    };
  }

  async closeEpisode(actor: AuthenticatedActor, episodeId: string, requestId: string) {
    const resolved = await this.resolveEpisodeAccess(actor, episodeId);
    const closedAt = new Date();

    await this.database.runInTenantTransaction(
      { facilityId: resolved.facility.id, actorId: actor.id },
      async (tx) => {
        await tx
          .update(careEpisodes)
          .set({ status: 'CLOSED', closedAt })
          .where(eq(careEpisodes.id, episodeId));
      },
    );

    await this.audit.record({
      facilityId: resolved.facility.id,
      actorId: actor.id,
      actorRole: actor.staffRole ?? actor.kind,
      resourceType: 'CARE_EPISODE',
      resourceId: episodeId,
      action: 'CLOSE_CARE_EPISODE',
      requestId,
    });

    return {
      episodeId,
      status: 'CLOSED',
      closedAt: closedAt.toISOString(),
    };
  }
}
