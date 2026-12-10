import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  StreamableFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { CarePlanDraftCreateDto, PatientAcknowledgementDto } from './care-plans.dto';
import { CarePlansService } from './care-plans.service';

@ApiTags('Care Plans')
@ApiBearerAuth()
@Controller()
export class CarePlansController {
  constructor(private readonly carePlansService: CarePlansService) {}

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER'] })
  @Get('episodes/:id/care-plan')
  @ApiOperation({ summary: 'Get latest clinician-published care plan snapshot for an episode' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: [
        'hasPublishedPlan',
        'episode',
        'instructions',
        'warningSigns',
        'followUps',
      ],
      properties: {
        hasPublishedPlan: { type: 'boolean' },
        episode: {
          type: 'object',
          required: [
            'episodeId',
            'pathway',
            'status',
            'startedAt',
            'facilityName',
            'emergencyPhone',
            'afterHoursRoute',
            'accessMode',
          ],
          properties: {
            episodeId: { type: 'string' },
            pathway: { type: 'string' },
            status: { type: 'string' },
            startedAt: { type: 'string' },
            facilityName: { type: 'string' },
            emergencyPhone: { type: 'string' },
            afterHoursRoute: { type: 'string' },
            accessMode: { type: 'string' },
          },
        },
        currentVersion: {
          type: 'object',
          nullable: true,
          required: [
            'id',
            'versionNumber',
            'reasonForVisitApproved',
            'sourceRef',
            'language',
            'verificationState',
            'authorName',
            'authorRole',
            'changeSummary',
            'publishedAt',
          ],
          properties: {
            id: { type: 'string' },
            versionNumber: { type: 'number' },
            reasonForVisitApproved: { type: 'string' },
            sourceRef: { type: 'string' },
            language: { type: 'string' },
            verificationState: { type: 'string' },
            authorName: { type: 'string' },
            authorRole: { type: 'string' },
            changeSummary: { type: 'string' },
            publishedAt: { type: 'string' },
            previousVersionNumber: { type: 'number', nullable: true },
            previousPublishedAt: { type: 'string', nullable: true },
          },
        },
        instructions: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'category', 'approvedText', 'sourceRef', 'verificationState', 'displayOrder'],
            properties: {
              id: { type: 'string' },
              category: { type: 'string' },
              approvedText: { type: 'string' },
              sourceRef: { type: 'string' },
              verificationState: { type: 'string' },
              displayOrder: { type: 'number' },
            },
          },
        },
        warningSigns: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'approvedText', 'actionText', 'contactRoute', 'displayOrder'],
            properties: {
              id: { type: 'string' },
              approvedText: { type: 'string' },
              actionText: { type: 'string' },
              contactRoute: { type: 'string' },
              displayOrder: { type: 'number' },
            },
          },
        },
        followUps: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'providerRef', 'locationText', 'bookingStatus', 'contactInstructions', 'sourceRef'],
            properties: {
              id: { type: 'string' },
              providerRef: { type: 'string' },
              locationText: { type: 'string' },
              appointmentAt: { type: 'string', nullable: true },
              bookingStatus: { type: 'string' },
              contactInstructions: { type: 'string' },
              sourceRef: { type: 'string' },
            },
          },
        },
        diff: {
          type: 'object',
          nullable: true,
          required: [
            'reasonChanged',
            'instructionsAdded',
            'instructionsRemoved',
            'warningSignsChanged',
            'summaryText',
          ],
          properties: {
            reasonChanged: { type: 'boolean' },
            instructionsAdded: { type: 'number' },
            instructionsRemoved: { type: 'number' },
            warningSignsChanged: { type: 'boolean' },
            summaryText: { type: 'string' },
          },
        },
        currentAcknowledgement: {
          type: 'object',
          nullable: true,
          required: ['id', 'planVersionId', 'versionNumber', 'status', 'acknowledgedAt'],
          properties: {
            id: { type: 'string' },
            planVersionId: { type: 'string' },
            versionNumber: { type: 'number' },
            status: { type: 'string' },
            note: { type: 'string', nullable: true },
            acknowledgedAt: { type: 'string' },
          },
        },
        previousAcknowledgement: {
          type: 'object',
          nullable: true,
          required: ['id', 'planVersionId', 'versionNumber', 'status', 'acknowledgedAt'],
          properties: {
            id: { type: 'string' },
            planVersionId: { type: 'string' },
            versionNumber: { type: 'number' },
            status: { type: 'string' },
            note: { type: 'string', nullable: true },
            acknowledgedAt: { type: 'string' },
          },
        },
      },
    },
  })
  getEpisodeCarePlan(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @RequestId() requestId: string,
  ) {
    return this.carePlansService.getEpisodeCarePlan(actor, id, requestId);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER', 'STAFF'] })
  @Get('episodes/:id/care-plan/pdf')
  @ApiOperation({ summary: 'Download printable clinician-confirmed discharge summary PDF' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    schema: {
      type: 'string',
      format: 'binary',
    },
  })
  @Header('Cache-Control', 'no-store')
  async exportEpisodeCarePlanPdf(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @RequestId() requestId: string,
  ): Promise<StreamableFile> {
    const exported = await this.carePlansService.exportCarePlanPdf(actor, id, requestId);
    return new StreamableFile(exported.buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="${exported.fileName}"`,
    });
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER'] })
  @Get('episodes/:id/care-plan/versions/diff')
  @ApiOperation({ summary: 'Get structured diff between latest and previous CarePlanVersions' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['hasDiff'],
      properties: {
        hasDiff: { type: 'boolean' },
        currentVersionNumber: { type: 'number', nullable: true },
        previousVersionNumber: { type: 'number', nullable: true },
        diff: {
          type: 'object',
          nullable: true,
          properties: {
            summaryText: { type: 'string' },
            reasonChanged: { type: 'boolean' },
            instructionsAdded: { type: 'number' },
            instructionsRemoved: { type: 'number' },
            warningSignsChanged: { type: 'boolean' },
          },
        },
      },
    },
  })
  getVersionDiff(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) {
    return this.carePlansService.getPlanVersionDiff(actor, id);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT'] })
  @UseInterceptors(IdempotencyInterceptor)
  @Post('episodes/:id/acknowledgements')
  @ApiOperation({ summary: 'Record patient receipt acknowledgement for a published CarePlanVersion' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'episodeId', 'planVersionId', 'status', 'acknowledgedAt'],
      properties: {
        id: { type: 'string' },
        episodeId: { type: 'string' },
        planVersionId: { type: 'string' },
        status: { type: 'string' },
        note: { type: 'string', nullable: true },
        acknowledgedAt: { type: 'string' },
      },
    },
  })
  acknowledgePlan(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: PatientAcknowledgementDto,
    @RequestId() requestId: string,
  ) {
    return this.carePlansService.acknowledgePlan(actor, id, dto, requestId);
  }

  @RequirePolicy({ allowedActorKinds: ['STAFF'] })
  @Get('clinician/episodes/:id/plans')
  @ApiOperation({ summary: 'List care plan drafts and immutable versions for clinician editor' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['versions'],
      properties: {
        planId: { type: 'string', nullable: true },
        versions: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'id',
              'versionNumber',
              'reasonForVisitApproved',
              'sourceRef',
              'language',
              'verificationState',
              'authorName',
              'createdAt',
              'instructions',
              'warningSigns',
              'followUps',
              'acknowledgements',
            ],
            properties: {
              id: { type: 'string' },
              versionNumber: { type: 'number' },
              reasonForVisitApproved: { type: 'string' },
              sourceRef: { type: 'string' },
              language: { type: 'string' },
              verificationState: { type: 'string' },
              authorName: { type: 'string' },
              reviewerName: { type: 'string', nullable: true },
              changeSummary: { type: 'string', nullable: true },
              publishedAt: { type: 'string', nullable: true },
              createdAt: { type: 'string' },
              instructions: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['id', 'category', 'approvedText', 'sourceRef', 'displayOrder'],
                  properties: {
                    id: { type: 'string' },
                    category: { type: 'string' },
                    approvedText: { type: 'string' },
                    sourceRef: { type: 'string' },
                    displayOrder: { type: 'number' },
                  },
                },
              },
              warningSigns: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['id', 'approvedText', 'actionText', 'contactRoute', 'displayOrder'],
                  properties: {
                    id: { type: 'string' },
                    approvedText: { type: 'string' },
                    actionText: { type: 'string' },
                    contactRoute: { type: 'string' },
                    displayOrder: { type: 'number' },
                  },
                },
              },
              followUps: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['id', 'providerRef', 'locationText', 'bookingStatus', 'contactInstructions', 'sourceRef'],
                  properties: {
                    id: { type: 'string' },
                    providerRef: { type: 'string' },
                    locationText: { type: 'string' },
                    appointmentAt: { type: 'string', nullable: true },
                    bookingStatus: { type: 'string' },
                    contactInstructions: { type: 'string' },
                    sourceRef: { type: 'string' },
                  },
                },
              },
              acknowledgements: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['id', 'status', 'acknowledgedAt'],
                  properties: {
                    id: { type: 'string' },
                    status: { type: 'string' },
                    note: { type: 'string', nullable: true },
                    acknowledgedAt: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
  })
  listPlansForStaff(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) {
    return this.carePlansService.listEpisodePlansForStaff(actor, id);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['COORDINATOR', 'NURSE', 'PHARMACIST', 'CLINICIAN'],
  })
  @Post('clinician/episodes/:id/plan-drafts')
  @ApiOperation({ summary: 'Create or update an unpublished care plan draft' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['planId', 'draftVersionId', 'versionNumber', 'verificationState'],
      properties: {
        planId: { type: 'string' },
        draftVersionId: { type: 'string' },
        versionNumber: { type: 'number' },
        verificationState: { type: 'string' },
      },
    },
  })
  savePlanDraft(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: CarePlanDraftCreateDto,
    @RequestId() requestId: string,
  ) {
    return this.carePlansService.createOrUpdateDraft(actor, id, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['COORDINATOR', 'NURSE', 'PHARMACIST', 'CLINICIAN'],
  })
  @Post('clinician/plans/:draftId/submit-review')
  @ApiOperation({ summary: 'Mark an unpublished draft as STAFF_REVIEWED for clinician sign-off' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['draftVersionId', 'versionNumber', 'verificationState'],
      properties: {
        draftVersionId: { type: 'string' },
        versionNumber: { type: 'number' },
        verificationState: { type: 'string' },
      },
    },
  })
  submitReview(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('draftId') draftId: string,
    @RequestId() requestId: string,
  ) {
    return this.carePlansService.submitDraftForReview(actor, draftId, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['CLINICIAN', 'PHARMACIST'],
  })
  @UseInterceptors(IdempotencyInterceptor)
  @Post('clinician/plans/:draftId/publish')
  @ApiOperation({ summary: 'Publish an immutable CLINICIAN_CONFIRMED CarePlanVersion snapshot' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['planVersionId', 'episodeId', 'versionNumber', 'verificationState', 'publishedAt'],
      properties: {
        planVersionId: { type: 'string' },
        episodeId: { type: 'string' },
        versionNumber: { type: 'number' },
        verificationState: { type: 'string' },
        publishedAt: { type: 'string' },
      },
    },
  })
  publishDraft(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('draftId') draftId: string,
    @RequestId() requestId: string,
  ) {
    return this.carePlansService.publishDraft(actor, draftId, requestId);
  }
}
