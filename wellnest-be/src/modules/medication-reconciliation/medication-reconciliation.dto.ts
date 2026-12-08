import { createZodDto } from 'nestjs-zod';
import {
  medicationDiscrepancyResolveSchema,
  medicationReportIssueSchema,
  medicationStatementInputSchema,
} from '@wellnest/validation';

export class MedicationStatementInputDto extends createZodDto(medicationStatementInputSchema) {}
export class MedicationReportIssueDto extends createZodDto(medicationReportIssueSchema) {}
export class MedicationDiscrepancyResolveDto extends createZodDto(
  medicationDiscrepancyResolveSchema,
) {}
