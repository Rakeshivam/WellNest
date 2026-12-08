import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import {
  ClinicianEpisodeCreateDto,
  IdentityGateConfirmDto,
  PatientSearchDto,
} from './care-episodes.dto';
import { CareEpisodesService } from './care-episodes.service';

@ApiTags('Care Episodes')
@ApiBearerAuth()
@Controller()
export class CareEpisodesController {
  constructor(private readonly episodesService: CareEpisodesService) {}

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER'] })
  @Get('me/shared-episodes')
  @ApiOperation({ summary: 'List episodes shared with the user as an active caregiver' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['sharedEpisodes'],
      properties: {
        sharedEpisodes: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'episodeId',
              'facilityName',
              'pathway',
              'status',
              'grantedScopes',
              'emergencyPhone',
            ],
            properties: {
              episodeId: { type: 'string' },
              facilityName: { type: 'string' },
              pathway: { type: 'string' },
              status: { type: 'string' },
              grantedScopes: { type: 'array', items: { type: 'string' } },
              expiresAt: { type: 'string', nullable: true },
              emergencyPhone: { type: 'string' },
            },
          },
        },
      },
    },
  })
  listSharedEpisodes(@CurrentActor() actor: AuthenticatedActor) {
    return this.episodesService.listSharedEpisodesForCaregiver(actor.id);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER', 'STAFF'] })
  @Get('episodes/:id')
  @ApiOperation({ summary: 'Get care episode details and treating facility contacts' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: [
        'episodeId',
        'facilityId',
        'facilityName',
        'emergencyPhone',
        'afterHoursRoute',
        'encounterRef',
        'pathway',
        'status',
        'startedAt',
        'accessMode',
        'careTeamName',
        'leadClinicianName',
      ],
      properties: {
        episodeId: { type: 'string' },
        facilityId: { type: 'string' },
        facilityName: { type: 'string' },
        emergencyPhone: { type: 'string' },
        afterHoursRoute: { type: 'string' },
        encounterRef: { type: 'string' },
        pathway: { type: 'string' },
        status: { type: 'string' },
        startedAt: { type: 'string' },
        closedAt: { type: 'string', nullable: true },
        accessMode: { type: 'string' },
        careTeamName: { type: 'string' },
        leadClinicianName: { type: 'string' },
      },
    },
  })
  getEpisodeOverview(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) {
    return this.episodesService.getEpisodeOverview(actor, id);
  }

  @RequirePolicy({ allowedActorKinds: ['STAFF'] })
  @Get('clinician/directory')
  @ApiOperation({ summary: 'Get facility info, care teams, and active clinical staff directory' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['facility', 'careTeams', 'staffMembers'],
      properties: {
        facility: {
          type: 'object',
          required: ['id', 'name', 'slug', 'emergencyPhone', 'afterHoursRoute'],
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            slug: { type: 'string' },
            emergencyPhone: { type: 'string' },
            afterHoursRoute: { type: 'string' },
          },
        },
        careTeams: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'name', 'pathway'],
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              pathway: { type: 'string' },
              escalationEmail: { type: 'string', nullable: true },
            },
          },
        },
        staffMembers: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'displayName', 'role', 'status'],
            properties: {
              id: { type: 'string' },
              displayName: { type: 'string' },
              role: { type: 'string' },
              email: { type: 'string', nullable: true },
              status: { type: 'string' },
            },
          },
        },
      },
    },
  })
  getFacilityDirectory(@CurrentActor() actor: AuthenticatedActor) {
    return this.episodesService.getFacilityDirectory(actor);
  }

  @RequirePolicy({ allowedActorKinds: ['STAFF'] })
  @Get('clinician/episodes')
  @ApiOperation({ summary: 'List facility care episodes for clinician queue' })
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
              'externalPatientRef',
              'identityVerificationState',
              'encounterRef',
              'pathway',
              'status',
              'patientLinked',
              'startedAt',
              'latestDraftPendingPublish',
              'openDiscrepancies',
              'openQuestionsCount',
            ],
            properties: {
              episodeId: { type: 'string' },
              externalPatientRef: { type: 'string' },
              identityVerificationState: { type: 'string' },
              encounterRef: { type: 'string' },
              pathway: { type: 'string' },
              status: { type: 'string' },
              careTeamName: { type: 'string', nullable: true },
              assignedStaffId: { type: 'string', nullable: true },
              assignedStaffName: { type: 'string', nullable: true },
              patientLinked: { type: 'boolean' },
              startedAt: { type: 'string' },
              latestVersionId: { type: 'string', nullable: true },
              latestVersionNumber: { type: 'number', nullable: true },
              latestVerificationState: { type: 'string', nullable: true },
              latestDraftPendingPublish: { type: 'boolean' },
              publishedVersionNumber: { type: 'number', nullable: true },
              publishedAt: { type: 'string', nullable: true },
              acknowledgementStatus: { type: 'string', nullable: true },
              acknowledgedAt: { type: 'string', nullable: true },
              openDiscrepancies: { type: 'number' },
              openQuestionsCount: { type: 'number' },
              earliestQuestionDueAt: { type: 'string', nullable: true },
            },
          },
        },
      },
    },
  })
  listFacilityEpisodes(@CurrentActor() actor: AuthenticatedActor) {
    return this.episodesService.listFacilityEpisodes(actor);
  }

  @RequirePolicy({ allowedActorKinds: ['STAFF'] })
  @Post('clinician/patients/search')
  @ApiOperation({ summary: 'Search linked facility episodes without placing PHI in URLs' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['results'],
      properties: {
        results: {
          type: 'array',
          items: {
            type: 'object',
            required: ['episodeId', 'externalPatientRef', 'encounterRef', 'pathway', 'status', 'startedAt'],
            properties: {
              episodeId: { type: 'string' },
              externalPatientRef: { type: 'string' },
              encounterRef: { type: 'string' },
              pathway: { type: 'string' },
              status: { type: 'string' },
              startedAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  searchPatients(@CurrentActor() actor: AuthenticatedActor, @Body() dto: PatientSearchDto) {
    return this.episodesService.searchPatients(actor, dto.query);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['CLINICIAN', 'COORDINATOR', 'NURSE', 'FACILITY_ADMIN'],
  })
  @Post('clinician/episodes')
  @ApiOperation({ summary: 'Create a new hospital care episode and optionally issue patient invite' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['episodeId', 'patientLinkId', 'encounterRef', 'pathway', 'status'],
      properties: {
        episodeId: { type: 'string' },
        patientLinkId: { type: 'string' },
        encounterRef: { type: 'string' },
        pathway: { type: 'string' },
        status: { type: 'string' },
        inviteCode: { type: 'string', nullable: true },
      },
    },
  })
  createEpisode(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: ClinicianEpisodeCreateDto,
    @RequestId() requestId: string,
  ) {
    return this.episodesService.createEpisode(actor, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['CLINICIAN', 'COORDINATOR', 'NURSE', 'PHARMACIST', 'FACILITY_ADMIN'],
  })
  @Post('clinician/episodes/:id/verify-identity')
  @ApiOperation({ summary: 'Confirm two patient identifiers against hospital source record before opening plan' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['episodeId', 'verificationState', 'verifiedAt'],
      properties: {
        episodeId: { type: 'string' },
        verificationState: { type: 'string' },
        verifiedAt: { type: 'string' },
      },
    },
  })
  confirmIdentityGate(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: IdentityGateConfirmDto,
    @RequestId() requestId: string,
  ) {
    return this.episodesService.confirmIdentityGate(actor, id, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['CLINICIAN', 'COORDINATOR', 'FACILITY_ADMIN'],
  })
  @Post('clinician/episodes/:id/close')
  @ApiOperation({ summary: 'Close a care episode and revoke caregiver episode access' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['episodeId', 'status', 'closedAt'],
      properties: {
        episodeId: { type: 'string' },
        status: { type: 'string' },
        closedAt: { type: 'string' },
      },
    },
  })
  closeEpisode(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @RequestId() requestId: string,
  ) {
    return this.episodesService.closeEpisode(actor, id, requestId);
  }
}
