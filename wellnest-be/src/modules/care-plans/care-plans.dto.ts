import { createZodDto } from 'nestjs-zod';
import { carePlanDraftCreateSchema, patientAcknowledgementSchema } from '@wellnest/validation';

export class CarePlanDraftCreateDto extends createZodDto(carePlanDraftCreateSchema) {}
export class PatientAcknowledgementDto extends createZodDto(patientAcknowledgementSchema) {}
