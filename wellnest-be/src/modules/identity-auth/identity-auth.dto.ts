import { createZodDto } from 'nestjs-zod';
import {
  otpRequestSchema,
  otpVerifySchema,
  refreshTokenSchema,
  staffLoginSchema,
} from '@wellnest/validation';

export class OtpRequestDto extends createZodDto(otpRequestSchema) {}
export class OtpVerifyDto extends createZodDto(otpVerifySchema) {}
export class StaffLoginDto extends createZodDto(staffLoginSchema) {}
export class RefreshTokenDto extends createZodDto(refreshTokenSchema) {}
