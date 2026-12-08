import { createZodDto } from 'nestjs-zod';
import {
  caregiverGrantUpdateSchema,
  caregiverInvitationSchema,
  consentUpdateSchema,
  inviteAcceptSchema,
} from '@wellnest/validation';

export class InviteAcceptDto extends createZodDto(inviteAcceptSchema) {}
export class ConsentUpdateDto extends createZodDto(consentUpdateSchema) {}
export class CaregiverInviteDto extends createZodDto(caregiverInvitationSchema) {}
export class CaregiverGrantUpdateDto extends createZodDto(caregiverGrantUpdateSchema) {}
