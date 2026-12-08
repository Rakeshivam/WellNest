import { Body, Controller, ForbiddenException, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { Public, RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { CreatePatientInviteDto, FacilityTenancyService } from './facility-tenancy.service';

@ApiTags('Facilities & Staff')
@Controller()
export class FacilityTenancyController {
  constructor(private readonly facilityService: FacilityTenancyService) {}

  @Public()
  @Get('facilities/:slug/public-info')
  @ApiOperation({ summary: 'Get facility emergency contact & after-hours routing info' })
  @ApiOkResponse({
    schema: {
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
  })
  getPublicInfo(@Param('slug') slug: string) {
    return this.facilityService.getPublicInfo(slug);
  }

  @ApiBearerAuth()
  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['CLINICIAN', 'COORDINATOR', 'NURSE', 'FACILITY_ADMIN'],
  })
  @Post('clinician/invitations')
  @ApiOperation({ summary: 'Issue a patient clinic invite code for an episode' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['inviteCode', 'episodeId', 'pathway'],
      properties: {
        inviteCode: { type: 'string' },
        episodeId: { type: 'string' },
        pathway: { type: 'string' },
      },
    },
  })
  issueInvite(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: CreatePatientInviteDto,
    @RequestId() requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context is required.');
    }
    return this.facilityService.issuePatientInvite({
      facilityId: actor.facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      dto,
      requestId,
    });
  }
}
