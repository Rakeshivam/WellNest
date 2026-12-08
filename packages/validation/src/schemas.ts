import { z } from 'zod';
import {
  CAREGIVER_SCOPES,
  CONSENT_PURPOSES,
  INSTRUCTION_CATEGORIES,
  MEAL_TIMINGS,
  MEDICATION_BUCKETS,
  MEDICATION_RECON_ACTIONS,
  OTP_CHANNELS,
  PATIENT_ACK_STATUSES,
  QUESTION_CATEGORIES,
  ROUTINE_KINDS,
  ROUTINE_LOG_STATUSES,
  TASK_OWNER_TYPES,
} from './enums.js';

export const uuidSchema = z.string().uuid();

export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
});

export const instructionInputSchema = z.object({
  category: z.enum(INSTRUCTION_CATEGORIES),
  approvedText: z.string().trim().min(3).max(4000),
  sourceRef: z.string().trim().min(1).max(500),
  displayOrder: z.number().int().min(0).max(500),
});

export const warningSignInputSchema = z.object({
  approvedText: z.string().trim().min(3).max(2000),
  actionText: z.string().trim().min(3).max(1000),
  contactRoute: z.string().trim().min(3).max(300),
  displayOrder: z.number().int().min(0).max(200),
});

export const carePlanDraftCreateSchema = z.object({
  reasonForVisitApproved: z.string().trim().min(3).max(1000),
  sourceRef: z.string().trim().min(1).max(500),
  language: z.string().trim().min(2).max(16).default('en'),
  instructions: z.array(instructionInputSchema).min(1).max(100),
  warningSigns: z.array(warningSignInputSchema).min(1).max(50),
});

export const medicationStructuredFieldsSchema = z.object({
  name: z.string().trim().min(1).max(300),
  strength: z.string().trim().max(100).optional(),
  dose: z.string().trim().max(100).optional(),
  route: z.string().trim().max(100).optional(),
  frequency: z.string().trim().max(200).optional(),
  duration: z.string().trim().max(150).optional(),
});

export const medicationStatementInputSchema = z.object({
  listBucket: z.enum(MEDICATION_BUCKETS),
  reconciliationAction: z.enum(MEDICATION_RECON_ACTIONS).nullable().optional(),
  rawSourceText: z.string().trim().min(1).max(2000),
  structuredFields: medicationStructuredFieldsSchema,
  sourceDocumentId: uuidSchema.nullable().optional(),
});

export const patientAcknowledgementSchema = z.object({
  planVersionId: uuidSchema,
  status: z.enum(PATIENT_ACK_STATUSES),
  note: z.string().trim().max(1000).optional(),
});

export const consentUpdateSchema = z.object({
  purpose: z.enum(CONSENT_PURPOSES),
  granted: z.boolean(),
});

export const caregiverInvitationSchema = z.object({
  caregiverName: z.string().trim().min(2).max(120),
  caregiverPhoneOrEmail: z.string().trim().min(5).max(150),
  scopes: z.array(z.enum(CAREGIVER_SCOPES)).min(1),
  expiresAt: z.string().datetime(),
});

export const questionSubmissionSchema = z.object({
  category: z.enum(QUESTION_CATEGORIES),
  message: z.string().trim().min(5).max(3000),
  emergencyNoticeAcknowledged: z.literal(true),
});

export const taskCreateSchema = z.object({
  title: z.string().trim().min(3).max(240),
  description: z.string().trim().max(2000).optional(),
  ownerType: z.enum(TASK_OWNER_TYPES),
  dueAt: z.string().datetime().nullable().optional(),
});

export const breakGlassRequestSchema = z.object({
  episodeId: uuidSchema,
  reasonCode: z.enum([
    'IMMEDIATE_PATIENT_SAFETY',
    'CLINICIAN_UNAVAILABLE_ESCALATION',
    'REGULATORY_AUDIT_RESPONSE',
  ]),
  justification: z.string().trim().min(15).max(1000),
});

export const otpRequestSchema = z.object({
  identifier: z.string().trim().min(5).max(150),
  channel: z.enum(OTP_CHANNELS),
  fullName: z.string().trim().min(2).max(120).optional(),
});

export const otpVerifySchema = z.object({
  identifier: z.string().trim().min(5).max(150),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  fullName: z.string().trim().min(2).max(120).optional(),
  deviceLabel: z.string().trim().min(2).max(120).default('Web Browser'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(20).max(512),
});

export const staffLoginSchema = z.object({
  facilitySlug: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(200),
  totpCode: z.string().trim().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
  deviceLabel: z.string().trim().min(2).max(120).default('Clinician Console'),
});

export const inviteAcceptSchema = z.object({
  inviteCode: z.string().trim().min(6).max(64),
  verificationValue: z.string().trim().min(2).max(64),
  consents: z.array(consentUpdateSchema).min(1),
});

export const caregiverGrantUpdateSchema = z.object({
  scopes: z.array(z.enum(CAREGIVER_SCOPES)).min(1).optional(),
  expiresAt: z.string().datetime().optional(),
});

const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const personalRoutineCreateSchema = z.object({
  kind: z.enum(ROUTINE_KINDS),
  title: z.string().trim().min(2).max(180),
  doseOrDetail: z.string().trim().max(240).optional(),
  mealTiming: z.enum(MEAL_TIMINGS).default('ANYTIME'),
  reminderTimes: z.array(z.string().regex(hhmmRegex, 'Time must be HH:MM (24-hour)')).min(1).max(8),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1).max(7).default([0, 1, 2, 3, 4, 5, 6]),
  timezone: z.string().trim().min(3).max(64).default('Asia/Kolkata'),
  hideDetailsOnLockScreen: z.boolean().default(true),
  disclaimerAccepted: z.literal(true),
});

export const personalRoutineUpdateSchema = personalRoutineCreateSchema
  .omit({ disclaimerAccepted: true })
  .partial()
  .extend({
    active: z.boolean().optional(),
  });

export const personalRoutineLogSchema = z.object({
  status: z.enum(ROUTINE_LOG_STATUSES),
  scheduledForIso: z.string().datetime(),
  snoozeMinutes: z.number().int().min(5).max(120).optional(),
});

