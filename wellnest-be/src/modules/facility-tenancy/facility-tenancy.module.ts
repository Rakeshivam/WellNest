import { Module } from '@nestjs/common';
import { FacilityTenancyController } from './facility-tenancy.controller';
import { FacilityTenancyService } from './facility-tenancy.service';

@Module({
  controllers: [FacilityTenancyController],
  providers: [FacilityTenancyService],
  exports: [FacilityTenancyService],
})
export class FacilityTenancyModule {}
