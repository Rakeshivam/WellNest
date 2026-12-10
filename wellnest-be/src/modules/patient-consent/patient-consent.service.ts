import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { sha256Hex } from '../../common/security/crypto.util';
import { DatabaseService } from '../../database/database.service';
import {
  careEpisodes,
  caregiverGrants,
  consentRecords,
  facilities,
  invitationTokens,
  patientLinks,
} from '../../database/schema';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import { NotificationsService } from '../notifications/notifications.service';
import type {
  CaregiverGrantUpdateDto,
  CaregiverInviteDto,
  ConsentUpdateDto,
  InviteAcceptDto,
} from './patient-consent.dto';

@Injectable()
export class PatientConsentService {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditLedgerService,
    private readonly notifications: NotificationsService,
  ) {}

  async previewClinicInvite(inviteCode: string) {
    const tokenHash = sha256Hex(inviteCode.trim().toUpperCase());
    const [row] = await this.database.db
      .select({
        facilityName: facilities.name,
        pathway: invitationTokens.pathway,
        expiresAt: invitationTokens.expiresAt,
        consumedAt: invitationTokens.consumedAt,
      })
      .from(invitationTokens)
      .innerJoin(facilities, eq(invitationTokens.facilityId, facilities.id))
      .where(eq(invitationTokens.tokenHash, tokenHash))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Invitation code not found.');
    }

    return {
      facilityName: row.facilityName,
      pathway: row.pathway,
      valid: row.consumedAt === null && row.expiresAt.getTime() > Date.now(),
      expiresAt: row.expiresAt.toISOString(),
    };
  }

  async acceptClinicInvite(params: {
    userId: string;
    dto: InviteAcceptDto;
    requestId: string;
  }) {
    const tokenHash = sha256Hex(params.dto.inviteCode.trim().toUpperCase());
    const rows = await this.database.db
      .select()
      .from(invitationTokens)
      .where(eq(invitationTokens.tokenHash, tokenHash))
      .limit(1);

    const invite = rows[0];
    if (!invite) {
      throw new NotFoundException('Invitation code not found.');
    }
    if (invite.consumedAt) {
      throw new BadRequestException('Invitation code has already been used.');
    }
    if (invite.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Invitation code has expired.');
    }
    if (invite.failedAttempts >= 5) {
      throw new ForbiddenException('Invitation locked due to too many failed verifications.');
    }

    const method = params.dto.verificationMethod ?? 'DOB';
    const rawValue = params.dto.verificationValue.trim();
    let verified = false;

    if (method === 'ENCOUNTER_LAST4') {
      const [episodeRow] = await this.database.runInTenantTransaction(
        { facilityId: invite.facilityId, actorId: params.userId },
        async (tx) =>
          tx
            .select({ encounterRef: careEpisodes.encounterRef })
            .from(careEpisodes)
            .where(eq(careEpisodes.id, invite.episodeId))
            .limit(1),
      );
      if (episodeRow && rawValue.length === 4) {
        verified =
          episodeRow.encounterRef.slice(-4).toUpperCase() === rawValue.toUpperCase();
      }
    } else {
      verified = sha256Hex(rawValue) === invite.verificationHash;
    }

    if (!verified) {
      await this.database.db
        .update(invitationTokens)
        .set({ failedAttempts: invite.failedAttempts + 1 })
        .where(eq(invitationTokens.id, invite.id));
      throw new ForbiddenException('Identity verification did not match.');
    }

    const now = new Date();
    const linked = await this.database.runInTenantTransaction(
      { facilityId: invite.facilityId, actorId: params.userId },
      async (tx) => {
        const [episode] = await tx
          .select()
          .from(careEpisodes)
          .where(eq(careEpisodes.id, invite.episodeId))
          .limit(1);

        if (!episode) {
          throw new NotFoundException('Care episode not found.');
        }

        await tx
          .update(patientLinks)
          .set({
            userId: params.userId,
            verificationState: 'VERIFIED',
          })
          .where(eq(patientLinks.id, episode.patientLinkId));

        await tx
          .update(invitationTokens)
          .set({ consumedAt: now })
          .where(eq(invitationTokens.id, invite.id));

        for (const consent of params.dto.consents) {
          if (consent.granted) {
            await tx.insert(consentRecords).values({
              subjectId: params.userId,
              facilityId: invite.facilityId,
              purpose: consent.purpose,
              scope: 'EPISODE_ACCESS',
              grantedAt: now,
            });
          }
        }

        return episode;
      },
    );

    await this.audit.record({
      facilityId: invite.facilityId,
      actorId: params.userId,
      actorRole: 'PATIENT',
      resourceType: 'CARE_EPISODE',
      resourceId: linked.id,
      action: 'ACCEPT_CLINIC_INVITE',
      requestId: params.requestId,
    });

    return {
      linked: true,
      episodeId: linked.id,
      pathway: linked.pathway,
      status: linked.status,
    };
  }

  async listMyEpisodes(userId: string) {
    const links = await this.database.db
      .select({
        patientLinkId: patientLinks.id,
        facilityId: patientLinks.facilityId,
        facilityName: facilities.name,
        emergencyPhone: facilities.emergencyPhone,
      })
      .from(patientLinks)
      .innerJoin(facilities, eq(patientLinks.facilityId, facilities.id))
      .where(eq(patientLinks.userId, userId));

    const results: Array<{
      episodeId: string;
      facilityId: string;
      facilityName: string;
      emergencyPhone: string;
      pathway: string;
      status: string;
      startedAt: string;
    }> = [];

    for (const link of links) {
      const episodes = await this.database.runInTenantTransaction(
        { facilityId: link.facilityId, actorId: userId },
        async (tx) =>
          tx
            .select()
            .from(careEpisodes)
            .where(eq(careEpisodes.patientLinkId, link.patientLinkId)),
      );
      for (const ep of episodes) {
        results.push({
          episodeId: ep.id,
          facilityId: link.facilityId,
          facilityName: link.facilityName,
          emergencyPhone: link.emergencyPhone,
          pathway: ep.pathway,
          status: ep.status,
          startedAt: ep.startedAt.toISOString(),
        });
      }
    }

    return { episodes: results };
  }

  async listConsents(userId: string) {
    const records = await this.database.db
      .select()
      .from(consentRecords)
      .where(eq(consentRecords.subjectId, userId))
      .orderBy(desc(consentRecords.grantedAt));

    return {
      consents: records.map((r) => ({
        id: r.id,
        purpose: r.purpose,
        granted: r.revokedAt === null,
        grantedAt: r.grantedAt.toISOString(),
        revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
      })),
    };
  }

  async updateConsent(userId: string, dto: ConsentUpdateDto) {
    const now = new Date();
    const existing = await this.database.db
      .select()
      .from(consentRecords)
      .where(
        and(
          eq(consentRecords.subjectId, userId),
          eq(consentRecords.purpose, dto.purpose),
          isNull(consentRecords.revokedAt),
        ),
      )
      .limit(1);

    if (!dto.granted) {
      if (existing[0]) {
        await this.database.db
          .update(consentRecords)
          .set({ revokedAt: now })
          .where(eq(consentRecords.id, existing[0].id));
      }
      return { purpose: dto.purpose, granted: false, updatedAt: now.toISOString() };
    }

    if (!existing[0]) {
      await this.database.db.insert(consentRecords).values({
        subjectId: userId,
        purpose: dto.purpose,
        scope: 'USER_CONTROLLED',
        grantedAt: now,
      });
    }

    return { purpose: dto.purpose, granted: true, updatedAt: now.toISOString() };
  }

  async inviteCaregiver(userId: string, dto: CaregiverInviteDto) {
    const expiresAt = new Date(dto.expiresAt);
    if (expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Caregiver grant expiry must be in the future.');
    }

    const [link] = await this.database.db
      .select()
      .from(patientLinks)
      .where(eq(patientLinks.userId, userId))
      .limit(1);

    const [created] = await this.database.db
      .insert(caregiverGrants)
      .values({
        ownerUserId: userId,
        facilityId: link?.facilityId ?? null,
        patientLinkId: link?.id ?? null,
        caregiverName: dto.caregiverName,
        caregiverContact: dto.caregiverPhoneOrEmail.trim().toLowerCase(),
        scopes: dto.scopes,
        expiresAt,
      })
      .returning();

    await this.notifications.scheduleSafeReminder({
      templateKey: 'CAREGIVER_INVITE_RECEIVED',
      referenceId: link?.id ?? created!.id,
      facilityId: link?.facilityId ?? null,
      channel: dto.caregiverPhoneOrEmail.includes('@') ? 'EMAIL' : 'PUSH',
    });

    return {
      id: created!.id,
      caregiverName: created!.caregiverName,
      caregiverContact: created!.caregiverContact,
      scopes: created!.scopes,
      expiresAt: created!.expiresAt?.toISOString() ?? null,
      revokedAt: null,
    };
  }

  async listCaregiverGrants(userId: string) {
    const rows = await this.database.db
      .select()
      .from(caregiverGrants)
      .where(eq(caregiverGrants.ownerUserId, userId))
      .orderBy(desc(caregiverGrants.createdAt));

    return {
      grants: rows.map((g) => ({
        id: g.id,
        caregiverName: g.caregiverName,
        caregiverContact: g.caregiverContact,
        scopes: g.scopes,
        expiresAt: g.expiresAt ? g.expiresAt.toISOString() : null,
        revokedAt: g.revokedAt ? g.revokedAt.toISOString() : null,
        active:
          g.revokedAt === null && (!g.expiresAt || g.expiresAt.getTime() > Date.now()),
      })),
    };
  }

  async updateCaregiverGrant(userId: string, grantId: string, dto: CaregiverGrantUpdateDto) {
    const [existing] = await this.database.db
      .select()
      .from(caregiverGrants)
      .where(and(eq(caregiverGrants.id, grantId), eq(caregiverGrants.ownerUserId, userId)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Caregiver grant not found.');
    }

    const [updated] = await this.database.db
      .update(caregiverGrants)
      .set({
        ...(dto.scopes ? { scopes: dto.scopes } : {}),
        ...(dto.expiresAt ? { expiresAt: new Date(dto.expiresAt) } : {}),
      })
      .where(eq(caregiverGrants.id, grantId))
      .returning();

    return {
      id: updated!.id,
      scopes: updated!.scopes,
      expiresAt: updated!.expiresAt ? updated!.expiresAt.toISOString() : null,
    };
  }

  async revokeCaregiverGrant(userId: string, grantId: string) {
    const [existing] = await this.database.db
      .select()
      .from(caregiverGrants)
      .where(and(eq(caregiverGrants.id, grantId), eq(caregiverGrants.ownerUserId, userId)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Caregiver grant not found.');
    }

    const revokedAt = new Date();
    await this.database.db
      .update(caregiverGrants)
      .set({ revokedAt })
      .where(eq(caregiverGrants.id, grantId));

    return { id: grantId, revokedAt: revokedAt.toISOString() };
  }
}
