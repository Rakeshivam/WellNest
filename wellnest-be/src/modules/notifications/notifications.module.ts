import { Global, Module } from '@nestjs/common';
import { MailTransportService } from './mail-transport.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, MailTransportService],
  exports: [NotificationsService, MailTransportService],
})
export class NotificationsModule {}
