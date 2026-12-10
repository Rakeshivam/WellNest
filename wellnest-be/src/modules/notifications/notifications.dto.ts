import { createZodDto } from 'nestjs-zod';
import { pushTokenDeactivateSchema, pushTokenRegisterSchema } from '@wellnest/validation';

export class PushTokenRegisterDto extends createZodDto(pushTokenRegisterSchema) {}
export class PushTokenDeactivateDto extends createZodDto(pushTokenDeactivateSchema) {}
