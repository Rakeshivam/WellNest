import { createZodDto } from 'nestjs-zod';
import { documentRegisterSchema } from '@wellnest/validation';

export class DocumentRegisterDto extends createZodDto(documentRegisterSchema) {}
