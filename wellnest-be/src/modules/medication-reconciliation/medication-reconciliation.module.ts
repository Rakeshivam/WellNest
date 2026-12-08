import { Module } from '@nestjs/common';
import { MedicationReconciliationController } from './medication-reconciliation.controller';
import { MedicationReconciliationService } from './medication-reconciliation.service';

@Module({
  controllers: [MedicationReconciliationController],
  providers: [MedicationReconciliationService],
  exports: [MedicationReconciliationService],
})
export class MedicationReconciliationModule {}
