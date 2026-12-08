import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { hospitalPilotRequestSchema } from '@wellnest/validation';
import { generateOpaqueToken, sha256Hex } from '../../common/security/crypto.util';
import { DatabaseService } from '../../database/database.service';
import {
  careEpisodes,
  facilities,
  hospitalPilotRequests,
  invitationTokens,
  patientLinks,
} from '../../database/schema';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';

export const createPatientInviteSchema = z.object({
  externalPatientRef: z.string().trim().min(2).max(100),
  encounterRef: z.string().trim().min(2).max(100),
  pathway: z.string().trim().min(2).max(120).default('Adult Elective Surgery Discharge'),
  verificationDob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD DOB format'),
});

export class CreatePatientInviteDto extends createZodDto(createPatientInviteSchema) {}
export class HospitalPilotRequestDto extends createZodDto(hospitalPilotRequestSchema) {}

@Injectable()
export class FacilityTenancyService {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditLedgerService,
  ) {}

  async getPublicInfo(slug: string) {
    const [facility] = await this.database.db
      .select({
        id: facilities.id,
        name: facilities.name,
        slug: facilities.slug,
        emergencyPhone: facilities.emergencyPhone,
        afterHoursRoute: facilities.afterHoursRoute,
      })
      .from(facilities)
      .where(eq(facilities.slug, slug.trim().toLowerCase()))
      .limit(1);

    if (!facility) {
      throw new NotFoundException('Facility not found.');
    }

    return facility;
  }

  async issuePatientInvite(params: {
    facilityId: string;
    actorId: string;
    actorRole: string;
    dto: CreatePatientInviteDto;
    requestId: string;
  }) {
    const code = `WN-${generateOpaqueToken(4).toUpperCase().slice(0, 6)}`;

    const result = await this.database.runInTenantTransaction(
      { facilityId: params.facilityId, actorId: params.actorId },
      async (tx) => {
        const [patientLink] = await tx
          .insert(patientLinks)
          .values({
            facilityId: params.facilityId,
            externalPatientRef: params.dto.externalPatientRef,
            verificationState: 'UNVERIFIED',
          })
          .returning();

        const [episode] = await tx
          .insert(careEpisodes)
          .values({
            facilityId: params.facilityId,
            patientLinkId: patientLink!.id,
            encounterRef: params.dto.encounterRef,
            pathway: params.dto.pathway,
            status: 'READY_FOR_DISCHARGE',
          })
          .returning();

        await tx.insert(invitationTokens).values({
          facilityId: params.facilityId,
          episodeId: episode!.id,
          targetRole: 'PATIENT',
          tokenHash: sha256Hex(code),
          verificationHash: sha256Hex(params.dto.verificationDob),
          pathway: params.dto.pathway,
          expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        });

        return {
          inviteCode: code,
          episodeId: episode!.id,
          pathway: params.dto.pathway,
        };
      },
    );

    await this.audit.record({
      facilityId: params.facilityId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      resourceType: 'INVITATION_TOKEN',
      resourceId: result.episodeId,
      action: 'ISSUE_PATIENT_INVITE',
      requestId: params.requestId,
    });

    return result;
  }

  async submitPilotRequest(dto: HospitalPilotRequestDto) {
    if (!dto.safetyLeadWorkEmail.includes('.')) {
      throw new BadRequestException('Please provide a valid hospital work email address.');
    }

    const [created] = await this.database.db
      .insert(hospitalPilotRequests)
      .values({
        hospitalName: dto.hospitalName.trim(),
        pathway: dto.pathway.trim(),
        safetyLeadName: dto.safetyLeadName.trim(),
        safetyLeadWorkEmail: dto.safetyLeadWorkEmail.trim().toLowerCase(),
        status: 'NEW',
      })
      .returning();

    return {
      submitted: true,
      requestId: created!.id,
      hospitalName: created!.hospitalName,
      pathway: created!.pathway,
    };
  }
}
