import { Body, Controller, Get, Param, Post, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import {
  MedicationDiscrepancyResolveDto,
  MedicationReportIssueDto,
  MedicationStatementInputDto,
} from './medication-reconciliation.dto';
import { MedicationReconciliationService } from './medication-reconciliation.service';

@ApiTags('Medication Reconciliation')
@ApiBearerAuth()
@Controller()
export class MedicationReconciliationController {
  constructor(private readonly medService: MedicationReconciliationService) {}

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER', 'STAFF'] })
  @Get('episodes/:id/medications')
  @ApiQuery({ name: 'versionId', required: false, type: String })
  @ApiOperation({
    summary: 'List episode medication statements with provenance and discrepancies (respects caregiver Exclude Meds)',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['statements', 'discrepancies'],
      properties: {
        planVersionId: { type: 'string', nullable: true },
        versionNumber: { type: 'number', nullable: true },
        statements: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'id',
              'listBucket',
              'rawSourceText',
              'structuredFields',
              'verificationState',
              'createdAt',
            ],
            properties: {
              id: { type: 'string' },
              listBucket: { type: 'string' },
              reconciliationAction: { type: 'string', nullable: true },
              rawSourceText: { type: 'string' },
              structuredFields: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string' },
                  strength: { type: 'string' },
                  dose: { type: 'string' },
                  route: { type: 'string' },
                  frequency: { type: 'string' },
                  duration: { type: 'string' },
                },
              },
              verificationState: { type: 'string' },
              verifierName: { type: 'string', nullable: true },
              verifierRole: { type: 'string', nullable: true },
              verifiedAt: { type: 'string', nullable: true },
              createdAt: { type: 'string' },
            },
          },
        },
        discrepancies: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'discrepancyType', 'resolutionState'],
            properties: {
              id: { type: 'string' },
              homeStatementId: { type: 'string', nullable: true },
              dischargeStatementId: { type: 'string', nullable: true },
              discrepancyType: { type: 'string' },
              resolutionState: { type: 'string' },
              resolutionNote: { type: 'string', nullable: true },
              resolvedAt: { type: 'string', nullable: true },
            },
          },
        },
      },
    },
  })
  listEpisodeMedications(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Query('versionId') versionId?: string,
  ) {
    return this.medService.listEpisodeMedications(actor, id, versionId);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER'] })
  @UseInterceptors(IdempotencyInterceptor)
  @Post('episodes/:id/medications/:medId/report-issue')
  @ApiOperation({ summary: 'Report a medication concern or mismatch to the clinical team' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['reported', 'questionId', 'status'],
      properties: {
        reported: { type: 'boolean' },
        questionId: { type: 'string' },
        status: { type: 'string' },
      },
    },
  })
  reportIssue(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Param('medId') medId: string,
    @Body() dto: MedicationReportIssueDto,
    @RequestId() requestId: string,
  ) {
    return this.medService.reportMedicationIssue(actor, id, medId, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['COORDINATOR', 'NURSE', 'PHARMACIST', 'CLINICIAN'],
  })
  @Post('clinician/plans/:versionId/medications')
  @ApiOperation({ summary: 'Add a medication statement to a draft version and detect discrepancies' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'listBucket', 'verificationState'],
      properties: {
        id: { type: 'string' },
        listBucket: { type: 'string' },
        verificationState: { type: 'string' },
      },
    },
  })
  addMedicationToDraft(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('versionId') versionId: string,
    @Body() dto: MedicationStatementInputDto,
    @RequestId() requestId: string,
  ) {
    return this.medService.addMedicationToDraft(actor, versionId, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['CLINICIAN', 'PHARMACIST'],
  })
  @Post('clinician/medications/:medId/verify')
  @ApiOperation({ summary: 'Verify a draft medication statement as clinician or pharmacist' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'verificationState', 'verifiedAt'],
      properties: {
        id: { type: 'string' },
        verificationState: { type: 'string' },
        verifiedAt: { type: 'string' },
      },
    },
  })
  verifyMedication(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('medId') medId: string,
    @RequestId() requestId: string,
  ) {
    return this.medService.verifyMedication(actor, medId, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['CLINICIAN', 'PHARMACIST'],
  })
  @Post('clinician/discrepancies/:discrepancyId/resolve')
  @ApiOperation({ summary: 'Resolve an open medication reconciliation discrepancy' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'resolutionState', 'resolvedAt'],
      properties: {
        id: { type: 'string' },
        resolutionState: { type: 'string' },
        resolvedAt: { type: 'string' },
      },
    },
  })
  resolveDiscrepancy(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('discrepancyId') discrepancyId: string,
    @Body() dto: MedicationDiscrepancyResolveDto,
    @RequestId() requestId: string,
  ) {
    return this.medService.resolveDiscrepancy(actor, discrepancyId, dto, requestId);
  }
}
