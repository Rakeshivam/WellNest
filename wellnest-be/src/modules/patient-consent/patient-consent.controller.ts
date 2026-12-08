import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { Public, RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import {
  CaregiverGrantUpdateDto,
  CaregiverInviteDto,
  ConsentUpdateDto,
  InviteAcceptDto,
} from './patient-consent.dto';
import { PatientConsentService } from './patient-consent.service';

@ApiTags('Patient, Consent & Caregivers')
@ApiBearerAuth()
@Controller()
export class PatientConsentController {
  constructor(private readonly consentService: PatientConsentService) {}

  @Public()
  @Get('invitations/preview/:code')
  @ApiOperation({ summary: 'Preview facility and pathway context for a clinic invite code (zero PHI)' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['facilityName', 'pathway', 'valid', 'expiresAt'],
      properties: {
        facilityName: { type: 'string' },
        pathway: { type: 'string' },
        valid: { type: 'boolean' },
        expiresAt: { type: 'string' },
      },
    },
  })
  previewInvite(@Param('code') code: string) {
    return this.consentService.previewClinicInvite(code);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT'] })
  @UseInterceptors(IdempotencyInterceptor)
  @Post('invitations/accept')
  @ApiOperation({ summary: 'Accept a hospital discharge invite and link episode to account' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['linked', 'episodeId', 'pathway', 'status'],
      properties: {
        linked: { type: 'boolean' },
        episodeId: { type: 'string' },
        pathway: { type: 'string' },
        status: { type: 'string' },
      },
    },
  })
  acceptInvite(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: InviteAcceptDto,
    @RequestId() requestId: string,
  ) {
    return this.consentService.acceptClinicInvite({
      userId: actor.id,
      dto,
      requestId,
    });
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT'] })
  @Get('me/episodes')
  @ApiOperation({ summary: 'List hospital care episodes linked to the authenticated user' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['episodes'],
      properties: {
        episodes: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'episodeId',
              'facilityId',
              'facilityName',
              'emergencyPhone',
              'pathway',
              'status',
              'startedAt',
            ],
            properties: {
              episodeId: { type: 'string' },
              facilityId: { type: 'string' },
              facilityName: { type: 'string' },
              emergencyPhone: { type: 'string' },
              pathway: { type: 'string' },
              status: { type: 'string' },
              startedAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  listMyEpisodes(@CurrentActor() actor: AuthenticatedActor) {
    return this.consentService.listMyEpisodes(actor.id);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT'] })
  @Get('me/consents')
  @ApiOperation({ summary: 'List granular DPDP consent records' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['consents'],
      properties: {
        consents: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'purpose', 'granted', 'grantedAt'],
            properties: {
              id: { type: 'string' },
              purpose: { type: 'string' },
              granted: { type: 'boolean' },
              grantedAt: { type: 'string' },
              revokedAt: { type: 'string', nullable: true },
            },
          },
        },
      },
    },
  })
  listConsents(@CurrentActor() actor: AuthenticatedActor) {
    return this.consentService.listConsents(actor.id);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT'] })
  @Post('me/consents')
  @ApiOperation({ summary: 'Grant or withdraw consent for a specific purpose' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['purpose', 'granted', 'updatedAt'],
      properties: {
        purpose: { type: 'string' },
        granted: { type: 'boolean' },
        updatedAt: { type: 'string' },
      },
    },
  })
  updateConsent(@CurrentActor() actor: AuthenticatedActor, @Body() dto: ConsentUpdateDto) {
    return this.consentService.updateConsent(actor.id, dto);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT'] })
  @Post('caregivers/invitations')
  @ApiOperation({ summary: 'Grant scoped, time-bounded access to a named caregiver' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'caregiverName', 'caregiverContact', 'scopes'],
      properties: {
        id: { type: 'string' },
        caregiverName: { type: 'string' },
        caregiverContact: { type: 'string' },
        scopes: { type: 'array', items: { type: 'string' } },
        expiresAt: { type: 'string', nullable: true },
        revokedAt: { type: 'string', nullable: true },
      },
    },
  })
  inviteCaregiver(@CurrentActor() actor: AuthenticatedActor, @Body() dto: CaregiverInviteDto) {
    return this.consentService.inviteCaregiver(actor.id, dto);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT'] })
  @Get('caregivers/grants')
  @ApiOperation({ summary: 'List caregiver grants issued by the user' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['grants'],
      properties: {
        grants: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'caregiverName', 'caregiverContact', 'scopes', 'active'],
            properties: {
              id: { type: 'string' },
              caregiverName: { type: 'string' },
              caregiverContact: { type: 'string' },
              scopes: { type: 'array', items: { type: 'string' } },
              expiresAt: { type: 'string', nullable: true },
              revokedAt: { type: 'string', nullable: true },
              active: { type: 'boolean' },
            },
          },
        },
      },
    },
  })
  listCaregiverGrants(@CurrentActor() actor: AuthenticatedActor) {
    return this.consentService.listCaregiverGrants(actor.id);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT'] })
  @Patch('caregivers/grants/:id')
  @ApiOperation({ summary: 'Update caregiver permission scopes or expiry' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'scopes'],
      properties: {
        id: { type: 'string' },
        scopes: { type: 'array', items: { type: 'string' } },
        expiresAt: { type: 'string', nullable: true },
      },
    },
  })
  updateCaregiverGrant(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: CaregiverGrantUpdateDto,
  ) {
    return this.consentService.updateCaregiverGrant(actor.id, id, dto);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT'] })
  @Delete('caregivers/grants/:id')
  @ApiOperation({ summary: 'Immediately revoke caregiver access' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'revokedAt'],
      properties: {
        id: { type: 'string' },
        revokedAt: { type: 'string' },
      },
    },
  })
  revokeCaregiverGrant(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) {
    return this.consentService.revokeCaregiverGrant(actor.id, id);
  }
}
