import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePolicy } from '../../common/decorators/policy.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { PushTokenDeactivateDto, PushTokenRegisterDto } from './notifications.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER'] })
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Post('push-tokens')
  @ApiOperation({ summary: 'Register or refresh a device push token for privacy-safe reminders' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['registered', 'platform'],
      properties: {
        registered: { type: 'boolean' },
        platform: { type: 'string' },
      },
    },
  })
  registerPushToken(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: PushTokenRegisterDto,
  ) {
    return this.notificationsService.registerPushToken(actor.id, dto);
  }

  @Post('push-tokens/deactivate')
  @ApiOperation({ summary: 'Deactivate a push token immediately on user sign-out or wipe' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['deactivated'],
      properties: {
        deactivated: { type: 'boolean' },
      },
    },
  })
  deactivatePushToken(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: PushTokenDeactivateDto,
  ) {
    return this.notificationsService.deactivatePushToken(actor.id, dto);
  }
}
