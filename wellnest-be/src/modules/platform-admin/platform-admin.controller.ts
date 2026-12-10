import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import {
  CreateTenantCareTeamDto,
  CreateTenantFacilityDto,
  CreateTenantStaffDto,
  ProvisionPilotTenantDto,
  UpdateTenantFacilityDto,
  UpdateTenantStaffDto,
} from './platform-admin.dto';
import { PlatformAdminService } from './platform-admin.service';

@ApiTags('Platform Super-Admin (Multi-Tenant)')
@ApiBearerAuth()
@RequirePolicy({ allowedActorKinds: ['STAFF'], allowedStaffRoles: ['SYSTEM_ADMIN'] })
@Controller('platform')
export class PlatformAdminController {
  constructor(private readonly platformService: PlatformAdminService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Cross-tenant platform overview, facility telemetry, and pilot requests' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['telemetry', 'tenants', 'pilotRequests'],
      properties: {
        telemetry: {
          type: 'object',
          required: [
            'totalFacilities',
            'totalStaffUsers',
            'totalPersonalUsers',
            'totalPatientLinks',
            'pendingPilotRequests',
            'databaseStatus',
            'redisStatus',
            'totalAuditEvents',
            'totalDocuments',
            'totalNotifications',
            'totalIntegrationEvents',
            'smtpEndpoint',
            'objectStorageMode',
          ],
          properties: {
            totalFacilities: { type: 'number' },
            totalStaffUsers: { type: 'number' },
            totalPersonalUsers: { type: 'number' },
            totalPatientLinks: { type: 'number' },
            pendingPilotRequests: { type: 'number' },
            databaseStatus: { type: 'string' },
            redisStatus: { type: 'string' },
            totalAuditEvents: { type: 'number' },
            totalDocuments: { type: 'number' },
            totalNotifications: { type: 'number' },
            totalIntegrationEvents: { type: 'number' },
            smtpEndpoint: { type: 'string' },
            objectStorageMode: { type: 'string' },
          },
        },
        tenants: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'id',
              'name',
              'slug',
              'emergencyPhone',
              'afterHoursRoute',
              'suspended',
              'pilotPathway',
              'staffCount',
              'activeStaffCount',
              'careTeamCount',
              'episodeCount',
              'openQuestionsCount',
              'auditEventsCount',
              'createdAt',
            ],
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              slug: { type: 'string' },
              emergencyPhone: { type: 'string' },
              afterHoursRoute: { type: 'string' },
              suspended: { type: 'boolean' },
              pilotPathway: { type: 'string' },
              staffCount: { type: 'number' },
              activeStaffCount: { type: 'number' },
              careTeamCount: { type: 'number' },
              episodeCount: { type: 'number' },
              openQuestionsCount: { type: 'number' },
              auditEventsCount: { type: 'number' },
              createdAt: { type: 'string' },
            },
          },
        },
        pilotRequests: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'id',
              'hospitalName',
              'pathway',
              'safetyLeadName',
              'safetyLeadWorkEmail',
              'status',
              'createdAt',
            ],
            properties: {
              id: { type: 'string' },
              hospitalName: { type: 'string' },
              pathway: { type: 'string' },
              safetyLeadName: { type: 'string' },
              safetyLeadWorkEmail: { type: 'string' },
              status: { type: 'string' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  getOverview(@CurrentActor() actor: AuthenticatedActor) {
    return this.platformService.getPlatformOverview(actor);
  }

  @Post('tenants')
  @ApiOperation({ summary: 'Provision a new hospital tenant with default team & optional admin' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['facility', 'defaultTeamId'],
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
        defaultTeamId: { type: 'string' },
        initialAdmin: {
          type: 'object',
          nullable: true,
          required: ['staffId', 'email', 'displayName', 'role', 'mfaSecret', 'otpauthUrl'],
          properties: {
            staffId: { type: 'string' },
            email: { type: 'string' },
            displayName: { type: 'string' },
            role: { type: 'string' },
            mfaSecret: { type: 'string' },
            otpauthUrl: { type: 'string' },
          },
        },
      },
    },
  })
  createTenant(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: CreateTenantFacilityDto,
    @RequestId() requestId: string,
  ) {
    return this.platformService.createTenantFacility(actor, dto, requestId);
  }

  @Patch('tenants/:facilityId')
  @ApiOperation({ summary: 'Update hospital tenant contacts, pathway, or suspension state' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'name', 'slug', 'emergencyPhone', 'afterHoursRoute', 'suspended'],
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        slug: { type: 'string' },
        emergencyPhone: { type: 'string' },
        afterHoursRoute: { type: 'string' },
        suspended: { type: 'boolean' },
      },
    },
  })
  updateTenant(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('facilityId') facilityId: string,
    @Body() dto: UpdateTenantFacilityDto,
    @RequestId() requestId: string,
  ) {
    return this.platformService.updateTenantFacility(actor, facilityId, dto, requestId);
  }

  @Get('tenants/:facilityId/details')
  @ApiOperation({ summary: 'Inspect care teams and staff roster for any tenant' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['facility', 'careTeams', 'staffMembers'],
      properties: {
        facility: {
          type: 'object',
          required: ['id', 'name', 'slug', 'emergencyPhone', 'afterHoursRoute', 'suspended'],
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            slug: { type: 'string' },
            emergencyPhone: { type: 'string' },
            afterHoursRoute: { type: 'string' },
            suspended: { type: 'boolean' },
          },
        },
        careTeams: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'name', 'pathway', 'createdAt'],
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              pathway: { type: 'string' },
              escalationEmail: { type: 'string', nullable: true },
              createdAt: { type: 'string' },
            },
          },
        },
        staffMembers: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'displayName', 'role', 'status', 'mfaEnforced', 'createdAt'],
            properties: {
              id: { type: 'string' },
              displayName: { type: 'string' },
              email: { type: 'string', nullable: true },
              role: { type: 'string' },
              status: { type: 'string' },
              mfaEnforced: { type: 'boolean' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  getTenantDetails(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('facilityId') facilityId: string,
  ) {
    return this.platformService.getTenantDetails(actor, facilityId);
  }

  @Post('tenants/:facilityId/care-teams')
  @ApiOperation({ summary: 'Create a clinical care team inside a hospital tenant' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'name', 'pathway', 'createdAt'],
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        pathway: { type: 'string' },
        escalationEmail: { type: 'string', nullable: true },
        createdAt: { type: 'string' },
      },
    },
  })
  createCareTeam(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('facilityId') facilityId: string,
    @Body() dto: CreateTenantCareTeamDto,
    @RequestId() requestId: string,
  ) {
    return this.platformService.createCareTeam(actor, facilityId, dto, requestId);
  }

  @Post('tenants/:facilityId/staff')
  @ApiOperation({ summary: 'Provision a new MFA-enforced staff user inside any hospital tenant' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['staffId', 'facilitySlug', 'email', 'displayName', 'role', 'mfaSecret', 'otpauthUrl'],
      properties: {
        staffId: { type: 'string' },
        facilitySlug: { type: 'string' },
        email: { type: 'string' },
        displayName: { type: 'string' },
        role: { type: 'string' },
        mfaSecret: { type: 'string' },
        otpauthUrl: { type: 'string' },
      },
    },
  })
  createStaffAccount(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('facilityId') facilityId: string,
    @Body() dto: CreateTenantStaffDto,
    @RequestId() requestId: string,
  ) {
    return this.platformService.createStaffAccount(actor, facilityId, dto, requestId);
  }

  @Post('tenants/:facilityId/staff/:staffId/status')
  @ApiOperation({ summary: 'Activate, suspend, or change role of a staff user in a tenant' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'status', 'role'],
      properties: {
        id: { type: 'string' },
        status: { type: 'string' },
        role: { type: 'string' },
      },
    },
  })
  updateStaffAccount(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('facilityId') facilityId: string,
    @Param('staffId') staffId: string,
    @Body() dto: UpdateTenantStaffDto,
    @RequestId() requestId: string,
  ) {
    return this.platformService.updateStaffAccount(actor, facilityId, staffId, dto, requestId);
  }

  @Post('tenants/:facilityId/staff/:staffId/reset-mfa')
  @ApiOperation({ summary: 'Rotate Base32 TOTP MFA secret for staff recovery' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['staffId', 'facilitySlug', 'email', 'mfaSecret', 'otpauthUrl'],
      properties: {
        staffId: { type: 'string' },
        facilitySlug: { type: 'string' },
        email: { type: 'string' },
        mfaSecret: { type: 'string' },
        otpauthUrl: { type: 'string' },
      },
    },
  })
  rotateStaffMfa(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('facilityId') facilityId: string,
    @Param('staffId') staffId: string,
    @RequestId() requestId: string,
  ) {
    return this.platformService.rotateStaffMfaSecret(actor, facilityId, staffId, requestId);
  }

  @Post('pilot-requests/:id/provision')
  @ApiOperation({ summary: 'Approve and convert a hospital pilot inquiry into an active live tenant' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['pilotRequestId', 'status', 'facility', 'defaultTeamId'],
      properties: {
        pilotRequestId: { type: 'string' },
        status: { type: 'string' },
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
        defaultTeamId: { type: 'string' },
        initialAdmin: {
          type: 'object',
          nullable: true,
          required: ['staffId', 'email', 'displayName', 'role', 'mfaSecret', 'otpauthUrl'],
          properties: {
            staffId: { type: 'string' },
            email: { type: 'string' },
            displayName: { type: 'string' },
            role: { type: 'string' },
            mfaSecret: { type: 'string' },
            otpauthUrl: { type: 'string' },
          },
        },
      },
    },
  })
  provisionPilot(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: ProvisionPilotTenantDto,
    @RequestId() requestId: string,
  ) {
    return this.platformService.provisionPilotRequest(actor, id, dto, requestId);
  }

  @Post('pilot-requests/:id/archive')
  @ApiOperation({ summary: 'Archive a hospital pilot request' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'status'],
      properties: {
        id: { type: 'string' },
        status: { type: 'string' },
      },
    },
  })
  archivePilot(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) {
    return this.platformService.archivePilotRequest(actor, id);
  }
}
