import { Body, Controller, Get, Param, Post, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import {
  QuestionInternalNoteDto,
  QuestionRespondDto,
  QuestionRouteDto,
  QuestionSubmissionDto,
  TaskCreateDto,
} from './tasks-questions.dto';
import { TasksQuestionsService } from './tasks-questions.service';

@ApiTags('Tasks & Questions')
@ApiBearerAuth()
@Controller()
export class TasksQuestionsController {
  constructor(private readonly tqService: TasksQuestionsService) {}

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER', 'STAFF'] })
  @Get('episodes/:id/tasks')
  @ApiOperation({ summary: 'List care episode follow-up tasks and submitted questions' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['tasks', 'questions'],
      properties: {
        tasks: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'title', 'ownerType', 'status', 'createdAt'],
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              description: { type: 'string', nullable: true },
              ownerType: { type: 'string' },
              status: { type: 'string' },
              dueAt: { type: 'string', nullable: true },
              completedAt: { type: 'string', nullable: true },
              createdAt: { type: 'string' },
            },
          },
        },
        questions: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'category', 'messageText', 'status', 'responseDueAt', 'createdAt'],
            properties: {
              id: { type: 'string' },
              category: { type: 'string' },
              messageText: { type: 'string' },
              status: { type: 'string' },
              responseText: { type: 'string', nullable: true },
              responseDueAt: { type: 'string' },
              respondedAt: { type: 'string', nullable: true },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  listEpisodeTasks(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) {
    return this.tqService.listEpisodeTasksAndQuestions(actor, id);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER'] })
  @UseInterceptors(IdempotencyInterceptor)
  @Post('tasks/:id/patient-completion')
  @ApiOperation({ summary: 'Mark a patient/caregiver task complete' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'status', 'completedAt'],
      properties: {
        id: { type: 'string' },
        status: { type: 'string' },
        completedAt: { type: 'string' },
      },
    },
  })
  completeTask(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @RequestId() requestId: string,
  ) {
    return this.tqService.completeTaskAsPatientOrCaregiver(actor, id, requestId);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER'] })
  @UseInterceptors(IdempotencyInterceptor)
  @Post('episodes/:id/questions')
  @ApiOperation({
    summary: 'Submit a structured care-plan question (requires urgent symptom disclaimer acknowledgement)',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'category', 'status', 'responseDueAt', 'createdAt'],
      properties: {
        id: { type: 'string' },
        category: { type: 'string' },
        status: { type: 'string' },
        responseDueAt: { type: 'string' },
        createdAt: { type: 'string' },
      },
    },
  })
  submitQuestion(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: QuestionSubmissionDto,
    @RequestId() requestId: string,
  ) {
    return this.tqService.submitQuestion(actor, id, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['COORDINATOR', 'NURSE', 'PHARMACIST', 'CLINICIAN'],
  })
  @Post('clinician/episodes/:id/tasks')
  @ApiOperation({ summary: 'Create a discharge transition task linked to an episode' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'title', 'ownerType', 'status'],
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        ownerType: { type: 'string' },
        status: { type: 'string' },
        dueAt: { type: 'string', nullable: true },
      },
    },
  })
  createTask(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: TaskCreateDto,
    @RequestId() requestId: string,
  ) {
    return this.tqService.createTaskAsStaff(actor, id, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['COORDINATOR', 'NURSE', 'PHARMACIST', 'CLINICIAN'],
  })
  @Post('tasks/:id/staff-verification')
  @ApiOperation({ summary: 'Verify completion of a task as care team staff' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'status', 'completedAt'],
      properties: {
        id: { type: 'string' },
        status: { type: 'string' },
        completedAt: { type: 'string' },
      },
    },
  })
  verifyTask(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @RequestId() requestId: string,
  ) {
    return this.tqService.verifyTaskAsStaff(actor, id, requestId);
  }

  @RequirePolicy({ allowedActorKinds: ['STAFF'] })
  @Get('clinician/questions')
  @ApiOperation({ summary: 'List facility SLA question triage queue' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['questions'],
      properties: {
        questions: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'id',
              'episodeId',
              'externalPatientRef',
              'identityVerificationState',
              'encounterRef',
              'pathway',
              'category',
              'messageText',
              'queueId',
              'priority',
              'status',
              'submittedByRole',
              'internalNotes',
              'responseDueAt',
              'createdAt',
            ],
            properties: {
              id: { type: 'string' },
              episodeId: { type: 'string' },
              externalPatientRef: { type: 'string' },
              identityVerificationState: { type: 'string' },
              encounterRef: { type: 'string' },
              pathway: { type: 'string' },
              category: { type: 'string' },
              messageText: { type: 'string' },
              queueId: { type: 'string' },
              priority: { type: 'string' },
              status: { type: 'string' },
              submittedByRole: { type: 'string' },
              assignedTeamId: { type: 'string', nullable: true },
              assignedTeamName: { type: 'string', nullable: true },
              assignedStaffId: { type: 'string', nullable: true },
              assignedStaffName: { type: 'string', nullable: true },
              assignedStaffRole: { type: 'string', nullable: true },
              internalNotes: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['actorName', 'note', 'createdAt'],
                  properties: {
                    actorName: { type: 'string' },
                    note: { type: 'string' },
                    createdAt: { type: 'string' },
                  },
                },
              },
              responseText: { type: 'string', nullable: true },
              respondedByName: { type: 'string', nullable: true },
              responseDueAt: { type: 'string' },
              respondedAt: { type: 'string', nullable: true },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  listFacilityQuestions(@CurrentActor() actor: AuthenticatedActor) {
    return this.tqService.listFacilityQuestions(actor);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['COORDINATOR', 'NURSE', 'PHARMACIST', 'CLINICIAN', 'FACILITY_ADMIN'],
  })
  @Post('clinician/questions/:id/route')
  @ApiOperation({ summary: 'Assign or escalate a patient question to a named care team member' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'status', 'priority', 'internalNotes'],
      properties: {
        id: { type: 'string' },
        status: { type: 'string' },
        priority: { type: 'string' },
        assignedTeamId: { type: 'string', nullable: true },
        assignedStaffId: { type: 'string', nullable: true },
        internalNotes: {
          type: 'array',
          items: {
            type: 'object',
            required: ['actorName', 'note', 'createdAt'],
            properties: {
              actorName: { type: 'string' },
              note: { type: 'string' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  routeQuestion(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: QuestionRouteDto,
    @RequestId() requestId: string,
  ) {
    return this.tqService.routeQuestion(actor, id, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['COORDINATOR', 'NURSE', 'PHARMACIST', 'CLINICIAN', 'FACILITY_ADMIN'],
  })
  @Post('clinician/questions/:id/notes')
  @ApiOperation({ summary: 'Record an internal clinical triage note on a question' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'internalNotes'],
      properties: {
        id: { type: 'string' },
        internalNotes: {
          type: 'array',
          items: {
            type: 'object',
            required: ['actorName', 'note', 'createdAt'],
            properties: {
              actorName: { type: 'string' },
              note: { type: 'string' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  addInternalNote(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: QuestionInternalNoteDto,
    @RequestId() requestId: string,
  ) {
    return this.tqService.addQuestionInternalNote(actor, id, dto, requestId);
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['COORDINATOR', 'NURSE', 'PHARMACIST', 'CLINICIAN'],
  })
  @Post('clinician/questions/:id/respond')
  @ApiOperation({ summary: 'Respond to a patient question and notify patient safely' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'status', 'respondedAt'],
      properties: {
        id: { type: 'string' },
        status: { type: 'string' },
        respondedAt: { type: 'string' },
      },
    },
  })
  respondQuestion(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: QuestionRespondDto,
    @RequestId() requestId: string,
  ) {
    return this.tqService.respondToQuestion(actor, id, dto, requestId);
  }
}
