import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePolicy } from '../../common/decorators/policy.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import {
  PersonalRoutineCreateDto,
  PersonalRoutineLogDto,
  PersonalRoutineUpdateDto,
} from './personal-routine.dto';
import { PersonalRoutineService } from './personal-routine.service';

@ApiTags('Personal Routine & Medicine Reminders')
@ApiBearerAuth()
@RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT'] })
@Controller('personal/routines')
export class PersonalRoutineController {
  constructor(private readonly routineService: PersonalRoutineService) {}

  @Get()
  @ApiOperation({ summary: 'List self-entered personal medicines, tasks, and reminder logs' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['items', 'recentLogs'],
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'id',
              'kind',
              'title',
              'mealTiming',
              'sourceOrigin',
              'reminderTimes',
              'daysOfWeek',
              'timezone',
              'hideDetailsOnLockScreen',
              'active',
              'createdAt',
            ],
            properties: {
              id: { type: 'string' },
              kind: { type: 'string' },
              title: { type: 'string' },
              doseOrDetail: { type: 'string', nullable: true },
              mealTiming: { type: 'string' },
              sourceOrigin: { type: 'string' },
              reminderTimes: { type: 'array', items: { type: 'string' } },
              daysOfWeek: { type: 'array', items: { type: 'number' } },
              timezone: { type: 'string' },
              hideDetailsOnLockScreen: { type: 'boolean' },
              active: { type: 'boolean' },
              createdAt: { type: 'string' },
            },
          },
        },
        recentLogs: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'itemId', 'status', 'scheduledFor', 'actedAt'],
            properties: {
              id: { type: 'string' },
              itemId: { type: 'string' },
              status: { type: 'string' },
              scheduledFor: { type: 'string' },
              actedAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  list(@CurrentActor() actor: AuthenticatedActor) {
    return this.routineService.listForUser(actor.id);
  }

  @Post()
  @ApiOperation({ summary: 'Save a self-entered medicine, routine task, or reminder schedule' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: [
        'id',
        'kind',
        'title',
        'mealTiming',
        'sourceOrigin',
        'reminderTimes',
        'daysOfWeek',
        'timezone',
        'hideDetailsOnLockScreen',
        'active',
        'createdAt',
      ],
      properties: {
        id: { type: 'string' },
        kind: { type: 'string' },
        title: { type: 'string' },
        doseOrDetail: { type: 'string', nullable: true },
        mealTiming: { type: 'string' },
        sourceOrigin: { type: 'string' },
        reminderTimes: { type: 'array', items: { type: 'string' } },
        daysOfWeek: { type: 'array', items: { type: 'number' } },
        timezone: { type: 'string' },
        hideDetailsOnLockScreen: { type: 'boolean' },
        active: { type: 'boolean' },
        createdAt: { type: 'string' },
      },
    },
  })
  create(@CurrentActor() actor: AuthenticatedActor, @Body() dto: PersonalRoutineCreateDto) {
    return this.routineService.createForUser(actor.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a self-entered routine or reminder schedule' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'active', 'title', 'reminderTimes'],
      properties: {
        id: { type: 'string' },
        active: { type: 'boolean' },
        title: { type: 'string' },
        reminderTimes: { type: 'array', items: { type: 'string' } },
      },
    },
  })
  update(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: PersonalRoutineUpdateDto,
  ) {
    return this.routineService.updateForUser(actor.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a self-entered routine item' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['deleted', 'id'],
      properties: {
        deleted: { type: 'boolean' },
        id: { type: 'string' },
      },
    },
  })
  remove(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) {
    return this.routineService.deleteForUser(actor.id, id);
  }

  @Post(':id/logs')
  @ApiOperation({ summary: 'Record medicine taken, task completed, or reminder snoozed' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'itemId', 'status', 'scheduledFor', 'actedAt'],
      properties: {
        id: { type: 'string' },
        itemId: { type: 'string' },
        status: { type: 'string' },
        scheduledFor: { type: 'string' },
        actedAt: { type: 'string' },
      },
    },
  })
  log(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: PersonalRoutineLogDto,
  ) {
    return this.routineService.logAction(actor.id, id, dto);
  }
}
