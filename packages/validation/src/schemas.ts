import { z } from 'zod';
import {
  BREAK_GLASS_REASON_CODES,
  CAREGIVER_SCOPES,
  CONSENT_PURPOSES,
  FOLLOW_UP_BOOKING_STATUSES,
  INSTRUCTION_CATEGORIES,
  INTEGRATION_SOURCE_SYSTEMS,
  INVITE_VERIFICATION_METHODS,
  MEAL_TIMINGS,
  MEDICATION_BUCKETS,
  MEDICATION_RECON_ACTIONS,
  OTP_CHANNELS,
  PATIENT_ACK_STATUSES,
  PUSH_PLATFORMS,
  QUESTION_CATEGORIES,
  QUESTION_PRIORITIES,
  ROUTINE_KINDS,
  ROUTINE_LOG_STATUSES,
  STAFF_ROLES,
  STAFF_STATUSES,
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

export const followUpInputSchema = z.object({
  providerRef: z.string().trim().min(2).max(200),
  locationText: z.string().trim().min(2).max(400),
  appointmentAt: z.string().datetime().nullable().optional(),
  bookingStatus: z.enum(FOLLOW_UP_BOOKING_STATUSES).default('CONFIRMED'),
  contactInstructions: z.string().trim().min(2).max(500),
  sourceRef: z.string().trim().min(1).max(300),
});

export const carePlanDraftCreateSchema = z.object({
  reasonForVisitApproved: z.string().trim().min(3).max(1000),
  sourceRef: z.string().trim().min(1).max(500),
  language: z.string().trim().min(2).max(16).default('en'),
  changeSummary: z.string().trim().max(1000).optional(),
  instructions: z.array(instructionInputSchema).min(1).max(100),
  warningSigns: z.array(warningSignInputSchema).min(1).max(50),
  followUps: z.array(followUpInputSchema).max(20).optional(),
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

/**
 * Normalizes email addresses (lowercase) and mobile phone numbers (10-digit Indian
 * numbers prefixed with +91, punctuation stripped) consistently across OTP request & verify.
 */
export function normalizeOtpIdentifier(identifier: string, channel?: 'SMS' | 'EMAIL'): string {
  const trimmed = identifier.trim();
  if (channel === 'EMAIL' || trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  const compact = trimmed.replace(/[\s()-]/g, '');
  if (/^[6-9]\d{9}$/.test(compact)) {
    return `+91${compact}`;
  }
  return compact.toLowerCase();
}

export function isValidSmsPhone(identifier: string): boolean {
  const compact = identifier.trim().replace(/[\s()-]/g, '');
  return /^[6-9]\d{9}$/.test(compact) || /^\+[1-9]\d{9,14}$/.test(compact);
}

export const otpRequestSchema = z
  .object({
    identifier: z.string().trim().min(5).max(150),
    channel: z.enum(OTP_CHANNELS),
    fullName: z.string().trim().min(2).max(120).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.channel === 'EMAIL') {
      if (!z.string().email().safeParse(data.identifier).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['identifier'],
          message: 'Enter a valid email address (for example: name@example.com).',
        });
      }
      return;
    }

    if (!isValidSmsPhone(data.identifier)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identifier'],
        message:
          'Enter a valid 10-digit mobile number or international number with country code (for example: +91 9876543210).',
      });
    }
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
  verificationMethod: z.enum(INVITE_VERIFICATION_METHODS).default('DOB'),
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

export const clinicianEpisodeCreateSchema = z.object({
  externalPatientRef: z.string().trim().min(2).max(100),
  encounterRef: z.string().trim().min(2).max(100),
  pathway: z.string().trim().min(2).max(120).default('Adult Elective Surgery Discharge'),
  verificationDob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD DOB format'),
  issueInvite: z.boolean().default(true),
});

export const patientSearchSchema = z.object({
  query: z.string().trim().min(1).max(120),
});

export const medicationReportIssueSchema = z.object({
  note: z.string().trim().min(5).max(2000),
});

export const medicationDiscrepancyResolveSchema = z.object({
  reconciliationAction: z.enum(MEDICATION_RECON_ACTIONS),
  resolutionNote: z.string().trim().min(3).max(1000),
});

export const questionRespondSchema = z.object({
  responseText: z.string().trim().min(3).max(3000),
  closeQuestion: z.boolean().default(true),
});

export const documentRegisterSchema = z.object({
  title: z.string().trim().min(2).max(160),
  mimeType: z.enum(['application/pdf', 'text/plain']).default('application/pdf'),
  contentText: z.string().trim().min(1).max(100000).optional(),
  contentBase64: z.string().trim().min(4).max(14_000_000).optional(),
});

export const hospitalPilotRequestSchema = z.object({
  hospitalName: z.string().trim().min(2).max(160),
  pathway: z.string().trim().min(2).max(120),
  safetyLeadName: z.string().trim().min(2).max(120),
  safetyLeadWorkEmail: z.string().trim().email(),
});

export const identityGateConfirmSchema = z.object({
  confirmedIdentifier: z.string().trim().min(2).max(100),
  verificationDob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD DOB format')
    .optional(),
});

export const questionRouteSchema = z.object({
  assignedTeamId: z.string().uuid().optional(),
  assignedStaffId: z.string().uuid().optional(),
  priority: z.enum(QUESTION_PRIORITIES).optional(),
  escalate: z.boolean().default(false),
  note: z.string().trim().max(1000).optional(),
});

export const questionInternalNoteSchema = z.object({
  note: z.string().trim().min(2).max(1000),
});

export const breakGlassCreateSchema = z.object({
  episodeId: z.string().uuid(),
  reasonCode: z.enum(BREAK_GLASS_REASON_CODES),
  justification: z.string().trim().min(8).max(1000),
  durationMinutes: z.number().int().min(5).max(120).default(15),
});

export const breakGlassReviewSchema = z.object({
  reviewNote: z.string().trim().min(3).max(500).optional(),
});

export const facilitySlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(64)
  .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens.');

export const createTenantFacilitySchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: facilitySlugSchema,
  emergencyPhone: z.string().trim().min(2).max(40),
  afterHoursRoute: z.string().trim().min(3).max(200),
  defaultPathway: z.string().trim().min(2).max(120).default('Adult Care Transition'),
  defaultTeamName: z.string().trim().min(2).max(120).default('Discharge Transition Team'),
  initialAdminName: z.string().trim().min(2).max(120).optional(),
  initialAdminEmail: z.string().trim().email().optional(),
  initialAdminPassword: z.string().min(10).max(120).optional(),
});

export const updateTenantFacilitySchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  emergencyPhone: z.string().trim().min(2).max(40).optional(),
  afterHoursRoute: z.string().trim().min(3).max(200).optional(),
  suspended: z.boolean().optional(),
  pilotPathway: z.string().trim().min(2).max(120).optional(),
});

export const createTenantCareTeamSchema = z.object({
  name: z.string().trim().min(2).max(120),
  pathway: z.string().trim().min(2).max(120),
  escalationEmail: z.string().trim().email().optional(),
});

export const createTenantStaffSchema = z.object({
  email: z.string().trim().email(),
  displayName: z.string().trim().min(2).max(120),
  role: z.enum(STAFF_ROLES),
  initialPassword: z.string().min(10).max(120),
});

export const updateTenantStaffSchema = z.object({
  status: z.enum(STAFF_STATUSES).optional(),
  role: z.enum(STAFF_ROLES).optional(),
});

export const provisionPilotTenantSchema = z.object({
  slug: facilitySlugSchema,
  emergencyPhone: z.string().trim().min(2).max(40).default('108'),
  afterHoursRoute: z.string().trim().min(3).max(200).default('24/7 Duty Clinical Desk'),
  initialAdminPassword: z.string().min(10).max(120),
});

export const pushTokenRegisterSchema = z.object({
  expoPushToken: z.string().trim().min(10).max(255),
  platform: z.enum(PUSH_PLATFORMS).default('ANDROID'),
  deviceLabel: z.string().trim().min(2).max(120).default('Wellnest Mobile'),
});

export const pushTokenDeactivateSchema = z.object({
  expoPushToken: z.string().trim().min(10).max(255),
});

export const fhirR4BundleIngestSchema = z.object({
  sourceSystem: z.enum(INTEGRATION_SOURCE_SYSTEMS).default('FHIR_R4'),
  deliveryId: z.string().trim().min(4).max(160).optional(),
  pathway: z.string().trim().min(2).max(120).optional(),
  issueInvite: z.boolean().default(false),
  verificationDob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD')
    .optional(),
  bundle: z.object({
    resourceType: z.literal('Bundle'),
    id: z.string().trim().min(1).max(200).optional(),
    type: z.string().trim().min(1).max(80).default('collection'),
    timestamp: z.string().optional(),
    entry: z
      .array(
        z.object({
          fullUrl: z.string().optional(),
          resource: z.record(z.unknown()),
        }),
      )
      .min(1)
      .max(200),
  }),
});

export const integrationConfigUpdateSchema = z.object({
  fhirEndpointUrl: z.string().url().optional(),
  abdmHipId: z.string().trim().min(2).max(120).optional(),
  autoIssueInvite: z.boolean().optional(),
});

