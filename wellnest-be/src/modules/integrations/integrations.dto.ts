import { createZodDto } from 'nestjs-zod';
import { fhirR4BundleIngestSchema, integrationConfigUpdateSchema } from '@wellnest/validation';

export class FhirR4BundleIngestDto extends createZodDto(fhirR4BundleIngestSchema) {}
export class IntegrationConfigUpdateDto extends createZodDto(integrationConfigUpdateSchema) {}
