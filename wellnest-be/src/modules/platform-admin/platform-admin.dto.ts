import { createZodDto } from 'nestjs-zod';
import {
  createTenantCareTeamSchema,
  createTenantFacilitySchema,
  createTenantStaffSchema,
  provisionPilotTenantSchema,
  updateTenantFacilitySchema,
  updateTenantStaffSchema,
} from '@wellnest/validation';

export class CreateTenantFacilityDto extends createZodDto(createTenantFacilitySchema) {}
export class UpdateTenantFacilityDto extends createZodDto(updateTenantFacilitySchema) {}
export class CreateTenantCareTeamDto extends createZodDto(createTenantCareTeamSchema) {}
export class CreateTenantStaffDto extends createZodDto(createTenantStaffSchema) {}
export class UpdateTenantStaffDto extends createZodDto(updateTenantStaffSchema) {}
export class ProvisionPilotTenantDto extends createZodDto(provisionPilotTenantSchema) {}
