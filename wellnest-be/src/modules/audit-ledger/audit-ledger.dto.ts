import { createZodDto } from 'nestjs-zod';
import { breakGlassCreateSchema, breakGlassReviewSchema } from '@wellnest/validation';

export class BreakGlassCreateDto extends createZodDto(breakGlassCreateSchema) {}
export class BreakGlassReviewDto extends createZodDto(breakGlassReviewSchema) {}
