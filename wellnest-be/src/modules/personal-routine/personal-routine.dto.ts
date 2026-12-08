import { createZodDto } from 'nestjs-zod';
import {
  personalRoutineCreateSchema,
  personalRoutineLogSchema,
  personalRoutineUpdateSchema,
} from '@wellnest/validation';

export class PersonalRoutineCreateDto extends createZodDto(personalRoutineCreateSchema) {}
export class PersonalRoutineUpdateDto extends createZodDto(personalRoutineUpdateSchema) {}
export class PersonalRoutineLogDto extends createZodDto(personalRoutineLogSchema) {}
