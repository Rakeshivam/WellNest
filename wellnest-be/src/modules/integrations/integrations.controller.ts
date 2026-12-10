import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { INTEGRATION_SOURCE_SYSTEMS, type IntegrationSourceSystem } from '@wellnest/validation';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { Public, RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { FhirR4BundleIngestDto, IntegrationConfigUpdateDto } from './integrations.dto';
import { IntegrationsService } from './integrations.service';

@ApiTags('EHR / FHIR R4 / ABDM Integrations')
@Controller()
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Public()
  @Post('integrations/webhooks/:facilitySlug/:sourceSystem')
  @ApiOperation({
    summary: 'Receive signed HL7 FHIR R4, ABDM HIP, or EHR discharge webhooks as IMPORTED_UNVERIFIED drafts',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: [
        'status',
        'eventId',
        'episodeId',
        'planVersionId',
        'verificationState',
        'externalPatientRef',
        'encounterRef',
      ],
      properties: {
        status: { type: 'string' },
        eventId: { type: 'string' },
        episodeId: { type: 'string', nullable: true },
        planVersionId: { type: 'string', nullable: true },
        verificationState: { type: 'string' },
        externalPatientRef: { type: 'string' },
        encounterRef: { type: 'string' },
        inviteCode: { type: 'string', nullable: true },
      },
    },
  })
  receiveSignedWebhook(
    @Param('facilitySlug') facilitySlug: string,
    @Param('sourceSystem') rawSourceSystem: string,
    @Headers('x-wellnest-signature') signatureHeader: string | undefined,
    @Headers('x-wellnest-timestamp') timestampHeader: string | undefined,
    @Headers('x-wellnest-delivery') deliveryIdHeader: string | undefined,
    @Req() req: RawBodyRequest<Record<string, unknown>>,
    @Body() payload: unknown,
    @RequestId() requestId: string,
  ) {
    const normalizedSource = rawSourceSystem.trim().toUpperCase();
    if (!INTEGRATION_SOURCE_SYSTEMS.includes(normalizedSource as IntegrationSourceSystem)) {
      throw new BadRequestException(
        `Unsupported sourceSystem '${rawSourceSystem}'. Expected one of: ${INTEGRATION_SOURCE_SYSTEMS.join(', ')}`,
      );
    }

    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(payload ?? {}), 'utf8');
    return this.integrationsService.ingestSignedWebhook({
      facilitySlug,
      sourceSystem: normalizedSource as IntegrationSourceSystem,
      signatureHeader,
      timestampHeader,
      deliveryIdHeader,
      rawBody,
      payload,
      requestId,
    });
  }

  @ApiBearerAuth()
  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['CLINICIAN', 'NURSE', 'COORDINATOR', 'PHARMACIST', 'FACILITY_ADMIN'],
  })
  @Post('clinician/integrations/fhir/import')
  @ApiOperation({
    summary: 'Import a FHIR R4 or ABDM Bundle from clinician workspace into IMPORTED_UNVERIFIED queue',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: [
        'status',
        'eventId',
        'episodeId',
        'planVersionId',
        'verificationState',
        'externalPatientRef',
        'encounterRef',
      ],
      properties: {
        status: { type: 'string' },
        eventId: { type: 'string' },
        episodeId: { type: 'string', nullable: true },
        planVersionId: { type: 'string', nullable: true },
        verificationState: { type: 'string' },
        externalPatientRef: { type: 'string' },
        encounterRef: { type: 'string' },
        inviteCode: { type: 'string', nullable: true },
      },
    },
  })
  importFhirBundle(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: FhirR4BundleIngestDto,
    @RequestId() requestId: string,
  ) {
    return this.integrationsService.ingestClinicianBundle(actor, dto, requestId);
  }

  @ApiBearerAuth()
  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['CLINICIAN', 'NURSE', 'COORDINATOR', 'PHARMACIST', 'FACILITY_ADMIN'],
  })
  @Get('clinician/integrations/events')
  @ApiOperation({ summary: 'List recent external EHR/FHIR R4/ABDM integration deliveries' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['events'],
      properties: {
        events: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'sourceSystem', 'deliveryId', 'eventType', 'status', 'receivedAt'],
            properties: {
              id: { type: 'string' },
              sourceSystem: { type: 'string' },
              deliveryId: { type: 'string' },
              eventType: { type: 'string' },
              externalPatientRef: { type: 'string', nullable: true },
              encounterRef: { type: 'string', nullable: true },
              episodeId: { type: 'string', nullable: true },
              planVersionId: { type: 'string', nullable: true },
              status: { type: 'string' },
              receivedAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  listEvents(@CurrentActor() actor: AuthenticatedActor) {
    return this.integrationsService.listIntegrationEvents(actor);
  }

  @ApiBearerAuth()
  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['FACILITY_ADMIN', 'CLINICIAN', 'SYSTEM_ADMIN'],
  })
  @Get('clinician/integrations/config')
  @ApiOperation({ summary: 'Inspect facility EHR/FHIR R4/ABDM endpoint configuration' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: [
        'facilitySlug',
        'webhookPath',
        'abdmWebhookPath',
        'webhookSecretPreview',
        'autoIssueInvite',
      ],
      properties: {
        facilitySlug: { type: 'string' },
        webhookPath: { type: 'string' },
        abdmWebhookPath: { type: 'string' },
        webhookSecretPreview: { type: 'string' },
        fhirEndpointUrl: { type: 'string', nullable: true },
        abdmHipId: { type: 'string', nullable: true },
        autoIssueInvite: { type: 'boolean' },
      },
    },
  })
  getConfig(@CurrentActor() actor: AuthenticatedActor) {
    return this.integrationsService.getIntegrationConfig(actor);
  }

  @ApiBearerAuth()
  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['FACILITY_ADMIN', 'SYSTEM_ADMIN'],
  })
  @Post('clinician/integrations/webhook-secret/rotate')
  @ApiOperation({ summary: 'Rotate facility-scoped HMAC webhook secret' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['facilitySlug', 'webhookSecret', 'webhookSecretPreview'],
      properties: {
        facilitySlug: { type: 'string' },
        webhookSecret: { type: 'string' },
        webhookSecretPreview: { type: 'string' },
      },
    },
  })
  rotateSecret(@CurrentActor() actor: AuthenticatedActor, @RequestId() requestId: string) {
    return this.integrationsService.rotateWebhookSecret(actor, requestId);
  }

  @ApiBearerAuth()
  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['FACILITY_ADMIN', 'SYSTEM_ADMIN'],
  })
  @Patch('clinician/integrations/config')
  @ApiOperation({ summary: 'Update facility FHIR endpoint URL, ABDM HIP ID, or auto-invite mode' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: [
        'facilitySlug',
        'webhookPath',
        'abdmWebhookPath',
        'webhookSecretPreview',
        'autoIssueInvite',
      ],
      properties: {
        facilitySlug: { type: 'string' },
        webhookPath: { type: 'string' },
        abdmWebhookPath: { type: 'string' },
        webhookSecretPreview: { type: 'string' },
        fhirEndpointUrl: { type: 'string', nullable: true },
        abdmHipId: { type: 'string', nullable: true },
        autoIssueInvite: { type: 'boolean' },
      },
    },
  })
  updateConfig(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: IntegrationConfigUpdateDto,
    @RequestId() requestId: string,
  ) {
    return this.integrationsService.updateIntegrationConfig(actor, dto, requestId);
  }
}
