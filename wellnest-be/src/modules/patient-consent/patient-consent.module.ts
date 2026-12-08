import { Module } from '@nestjs/common';
import { PatientConsentController } from './patient-consent.controller';
import { PatientConsentService } from './patient-consent.service';

@Module({
  controllers: [PatientConsentController],
  providers: [PatientConsentService],
  exports: [PatientConsentService],
})
export class PatientConsentModule {}
