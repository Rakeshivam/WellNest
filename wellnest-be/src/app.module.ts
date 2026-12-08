import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ZodValidationPipe } from 'nestjs-zod';
import { GlobalExceptionFilter } from './common/filters/http-exception.filter';
import { AuthGuard } from './common/guards/auth.guard';
import { PolicyGuard } from './common/guards/policy.guard';
import { DatabaseModule } from './database/database.module';
import { RedisModule } from './redis/redis.module';
import { AuditLedgerModule } from './modules/audit-ledger/audit-ledger.module';
import { CareEpisodesModule } from './modules/care-episodes/care-episodes.module';
import { CarePlansModule } from './modules/care-plans/care-plans.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { FacilityTenancyModule } from './modules/facility-tenancy/facility-tenancy.module';
import { HealthModule } from './modules/health/health.module';
import { IdentityAuthModule } from './modules/identity-auth/identity-auth.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { MedicationReconciliationModule } from './modules/medication-reconciliation/medication-reconciliation.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PatientConsentModule } from './modules/patient-consent/patient-consent.module';
import { PersonalRoutineModule } from './modules/personal-routine/personal-routine.module';
import { PlatformAdminModule } from './modules/platform-admin/platform-admin.module';
import { TasksQuestionsModule } from './modules/tasks-questions/tasks-questions.module';

@Module({
  imports: [
    DatabaseModule,
    RedisModule,
    HealthModule,
    AuditLedgerModule,
    IdentityAuthModule,
    FacilityTenancyModule,
    PatientConsentModule,
    PersonalRoutineModule,
    CareEpisodesModule,
    CarePlansModule,
    MedicationReconciliationModule,
    TasksQuestionsModule,
    NotificationsModule,
    DocumentsModule,
    IntegrationsModule,
    PlatformAdminModule,
  ],
  providers: [
    {
      provide: APP_PIPE,
      useClass: ZodValidationPipe,
    },
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PolicyGuard,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
