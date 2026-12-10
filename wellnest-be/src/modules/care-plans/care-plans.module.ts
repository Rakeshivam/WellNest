import { Module } from '@nestjs/common';
import { CareEpisodesModule } from '../care-episodes/care-episodes.module';
import { CarePlanPdfService } from './care-plan-pdf.service';
import { CarePlansController } from './care-plans.controller';
import { CarePlansService } from './care-plans.service';

@Module({
  imports: [CareEpisodesModule],
  controllers: [CarePlansController],
  providers: [CarePlansService, CarePlanPdfService],
  exports: [CarePlansService, CarePlanPdfService],
})
export class CarePlansModule {}
