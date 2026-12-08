import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { BreakGlassCreateDto, BreakGlassReviewDto } from './audit-ledger.dto';
import { AuditLedgerService } from './audit-ledger.service';

@ApiTags('Governance & Audit Ledger')
@ApiBearerAuth()
@Controller()
export class AuditLedgerController {
  constructor(private readonly auditService: AuditLedgerService) {}

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: [
      'FACILITY_ADMIN',
      'SYSTEM_ADMIN',
      'CLINICIAN',
      'PHARMACIST',
      'COORDINATOR',
      'NURSE',
    ],
  })
  @Get('admin/governance')
  @ApiQuery({ name: 'eventType', required: false, type: String })
  @ApiQuery({ name: 'timeframe', required: false, enum: ['today', '7d', 'all'] })
  @ApiOperation({ summary: 'Get immutable facility audit ledger, hash chain integrity, and break-glass sessions' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: [
        'totalEvents',
        'chainVerifiedPercent',
        'latestCheckpointAt',
        'activeBreakGlassCount',
        'pendingReviewCount',
        'breakGlassSessions',
        'events',
      ],
      properties: {
        totalEvents: { type: 'number' },
        chainVerifiedPercent: { type: 'number' },
        latestCheckpointAt: { type: 'string' },
        activeBreakGlassCount: { type: 'number' },
        pendingReviewCount: { type: 'number' },
        breakGlassSessions: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'id',
              'clinicianName',
              'clinicianRole',
              'episodeId',
              'encounterRef',
              'patientRef',
              'reasonCode',
              'justification',
              'expiresAt',
              'createdAt',
              'isActive',
              'needsReview',
            ],
            properties: {
              id: { type: 'string' },
              clinicianName: { type: 'string' },
              clinicianRole: { type: 'string' },
              episodeId: { type: 'string' },
              encounterRef: { type: 'string' },
              patientRef: { type: 'string' },
              reasonCode: { type: 'string' },
              justification: { type: 'string' },
              expiresAt: { type: 'string' },
              reviewedByName: { type: 'string', nullable: true },
              reviewedAt: { type: 'string', nullable: true },
              createdAt: { type: 'string' },
              isActive: { type: 'boolean' },
              needsReview: { type: 'boolean' },
            },
          },
        },
        events: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'id',
              'actorId',
              'actorName',
              'actorRole',
              'resourceType',
              'resourceId',
              'action',
              'requestId',
              'prevHash',
              'eventHash',
              'chainValid',
              'occurredAt',
            ],
            properties: {
              id: { type: 'string' },
              actorId: { type: 'string' },
              actorName: { type: 'string' },
              actorRole: { type: 'string' },
              resourceType: { type: 'string' },
              resourceId: { type: 'string' },
              action: { type: 'string' },
              requestId: { type: 'string' },
              subjectEncounterRef: { type: 'string', nullable: true },
              subjectPatientRef: { type: 'string', nullable: true },
              metadata: { type: 'object', additionalProperties: true },
              prevHash: { type: 'string' },
              eventHash: { type: 'string' },
              chainValid: { type: 'boolean' },
              occurredAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  getGovernance(
    @CurrentActor() actor: AuthenticatedActor,
    @Query('eventType') eventType?: string,
    @Query('timeframe') timeframe?: 'today' | '7d' | 'all',
  ) {
    return this.auditService.getGovernanceDashboard(actor, { eventType, timeframe });
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['CLINICIAN', 'FACILITY_ADMIN', 'SYSTEM_ADMIN'],
  })
  @Post('admin/break-glass')
  @ApiOperation({ summary: 'Grant a time-bounded break-glass emergency clinical read session' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'episodeId', 'reasonCode', 'expiresAt'],
      properties: {
        id: { type: 'string' },
        episodeId: { type: 'string' },
        reasonCode: { type: 'string' },
        expiresAt: { type: 'string' },
      },
    },
  })
  grantBreakGlass(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: BreakGlassCreateDto,
    @RequestId() requestId: string,
  ) {
    return this.auditService.grantBreakGlassAccess(actor, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['FACILITY_ADMIN', 'SYSTEM_ADMIN'],
  })
  @Post('admin/break-glass/:id/review')
  @ApiOperation({ summary: 'Record compliance review sign-off for a break-glass emergency session' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'reviewedAt', 'reviewedBy'],
      properties: {
        id: { type: 'string' },
        reviewedAt: { type: 'string' },
        reviewedBy: { type: 'string' },
      },
    },
  })
  reviewBreakGlass(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: BreakGlassReviewDto,
    @RequestId() requestId: string,
  ) {
    return this.auditService.reviewBreakGlassAccess(actor, id, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['FACILITY_ADMIN', 'SYSTEM_ADMIN'],
  })
  @Post('admin/audit-ledger/export')
  @ApiOperation({ summary: 'Generate a cryptographically signed audit ledger export bundle' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['exportedAt', 'facilityId', 'totalEvents', 'verifiedPercent', 'exportDigest', 'events'],
      properties: {
        exportedAt: { type: 'string' },
        facilityId: { type: 'string' },
        totalEvents: { type: 'number' },
        verifiedPercent: { type: 'number' },
        exportDigest: { type: 'string' },
        events: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
    },
  })
  exportLedger(@CurrentActor() actor: AuthenticatedActor, @RequestId() requestId: string) {
    return this.auditService.exportSignedLedger(actor, requestId);
  }
}
