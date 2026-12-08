import { createZodDto } from 'nestjs-zod';
import {
  clinicianEpisodeCreateSchema,
  identityGateConfirmSchema,
  patientSearchSchema,
} from '@wellnest/validation';

export class ClinicianEpisodeCreateDto extends createZodDto(clinicianEpisodeCreateSchema) {}
export class PatientSearchDto extends createZodDto(patientSearchSchema) {}
export class IdentityGateConfirmDto extends createZodDto(identityGateConfirmSchema) {}
