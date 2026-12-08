import { createZodDto } from 'nestjs-zod';
import {
  questionInternalNoteSchema,
  questionRespondSchema,
  questionRouteSchema,
  questionSubmissionSchema,
  taskCreateSchema,
} from '@wellnest/validation';

export class TaskCreateDto extends createZodDto(taskCreateSchema) {}
export class QuestionSubmissionDto extends createZodDto(questionSubmissionSchema) {}
export class QuestionRespondDto extends createZodDto(questionRespondSchema) {}
export class QuestionRouteDto extends createZodDto(questionRouteSchema) {}
export class QuestionInternalNoteDto extends createZodDto(questionInternalNoteSchema) {}
