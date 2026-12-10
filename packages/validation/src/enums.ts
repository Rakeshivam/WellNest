export const VERIFICATION_STATES = [
  'IMPORTED_UNVERIFIED',
  'STAFF_REVIEWED',
  'CLINICIAN_CONFIRMED',
] as const;
export type VerificationState = (typeof VERIFICATION_STATES)[number];

export const EPISODE_STATUSES = [
  'ACTIVE_INPATIENT',
  'READY_FOR_DISCHARGE',
  'DISCHARGED_ACTIVE',
  'CLOSED',
  'CANCELLED',
] as const;
export type EpisodeStatus = (typeof EPISODE_STATUSES)[number];

export const MEDICATION_BUCKETS = ['HOME', 'DISCHARGE', 'RECONCILED'] as const;
export type MedicationBucket = (typeof MEDICATION_BUCKETS)[number];

export const MEDICATION_RECON_ACTIONS = ['CONTINUE', 'MODIFY', 'STOP', 'NEW'] as const;
export type MedicationReconciliationAction = (typeof MEDICATION_RECON_ACTIONS)[number];

export const MEDICATION_VERIFICATION_STATES = [
  'UNVERIFIED',
  'DISCREPANCY_FLAGGED',
  'VERIFIED',
] as const;
export type MedicationVerificationState = (typeof MEDICATION_VERIFICATION_STATES)[number];

export const STAFF_ROLES = [
  'COORDINATOR',
  'NURSE',
  'PHARMACIST',
  'CLINICIAN',
  'FACILITY_ADMIN',
  'SYSTEM_ADMIN',
] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const CAREGIVER_SCOPES = [
  'VIEW_PLAN',
  'VIEW_MEDICATIONS',
  'VIEW_TASKS',
  'COMPLETE_PATIENT_TASKS',
  'SUBMIT_QUESTIONS',
  'VIEW_APPOINTMENTS',
] as const;
export type CaregiverScope = (typeof CAREGIVER_SCOPES)[number];

export const CONSENT_PURPOSES = [
  'CARE_PLAN_ACCESS',
  'CAREGIVER_SHARING',
  'NOTIFICATIONS',
  'PSEUDONYMOUS_ANALYTICS',
] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

export const PATIENT_ACK_STATUSES = [
  'UNDERSTOOD',
  'HAS_QUESTIONS',
  'NEEDS_CORRECTION',
] as const;
export type PatientAckStatus = (typeof PATIENT_ACK_STATUSES)[number];

export const TASK_OWNER_TYPES = ['PATIENT', 'CAREGIVER', 'STAFF'] as const;
export type TaskOwnerType = (typeof TASK_OWNER_TYPES)[number];

export const TASK_STATUSES = [
  'PENDING',
  'PATIENT_COMPLETED',
  'STAFF_VERIFIED',
  'SKIPPED',
  'EXPIRED',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const QUESTION_CATEGORIES = [
  'MEDICATION_CONCERN',
  'APPOINTMENT_SCHEDULING',
  'INSTRUCTION_CLARIFICATION',
  'WRONG_INFO_REPORT',
  'GENERAL',
] as const;
export type QuestionCategory = (typeof QUESTION_CATEGORIES)[number];

export const QUESTION_STATUSES = [
  'OPEN',
  'ASSIGNED',
  'ESCALATED',
  'RESPONDED',
  'CLOSED',
] as const;
export type QuestionStatus = (typeof QUESTION_STATUSES)[number];

export const INSTRUCTION_CATEGORIES = [
  'REASON_FOR_VISIT',
  'WOUND_CARE',
  'ACTIVITY',
  'DIET',
  'GENERAL',
] as const;
export type InstructionCategory = (typeof INSTRUCTION_CATEGORIES)[number];

export const ACTOR_KINDS = ['PERSONAL_USER', 'PATIENT', 'CAREGIVER', 'STAFF', 'SYSTEM'] as const;
export type ActorKind = (typeof ACTOR_KINDS)[number];

export const SOURCE_ORIGINS = ['SELF_ENTERED', 'HOSPITAL_VERIFIED'] as const;
export type SourceOrigin = (typeof SOURCE_ORIGINS)[number];

export const OTP_CHANNELS = ['SMS', 'EMAIL'] as const;
export type OtpChannel = (typeof OTP_CHANNELS)[number];

export const ROUTINE_KINDS = ['MEDICINE', 'CARE_TASK', 'APPOINTMENT'] as const;
export type RoutineKind = (typeof ROUTINE_KINDS)[number];

export const MEAL_TIMINGS = ['BEFORE_FOOD', 'AFTER_FOOD', 'BEDTIME', 'ANYTIME'] as const;
export type MealTiming = (typeof MEAL_TIMINGS)[number];

export const ROUTINE_LOG_STATUSES = ['TAKEN', 'COMPLETED', 'SNOOZED', 'SKIPPED'] as const;
export type RoutineLogStatus = (typeof ROUTINE_LOG_STATUSES)[number];

export const INVITE_VERIFICATION_METHODS = ['DOB', 'ENCOUNTER_LAST4'] as const;
export type InviteVerificationMethod = (typeof INVITE_VERIFICATION_METHODS)[number];

export const FOLLOW_UP_BOOKING_STATUSES = ['CONFIRMED', 'PENDING', 'RESCHEDULE_REQUESTED'] as const;
export type FollowUpBookingStatus = (typeof FOLLOW_UP_BOOKING_STATUSES)[number];

export const QUESTION_PRIORITIES = ['NORMAL', 'HIGH'] as const;
export type QuestionPriority = (typeof QUESTION_PRIORITIES)[number];

export const BREAK_GLASS_REASON_CODES = [
  'EMERGENCY_CARE',
  'COVERAGE_HANDOFF',
  'SAFETY_AUDIT',
] as const;
export type BreakGlassReasonCode = (typeof BREAK_GLASS_REASON_CODES)[number];

export const PILOT_REQUEST_STATUSES = ['NEW', 'PROVISIONED', 'ARCHIVED'] as const;
export type PilotRequestStatus = (typeof PILOT_REQUEST_STATUSES)[number];

export const STAFF_STATUSES = ['ACTIVE', 'SUSPENDED'] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];

export const PUSH_PLATFORMS = ['ANDROID', 'IOS', 'WEB'] as const;
export type PushPlatform = (typeof PUSH_PLATFORMS)[number];

export const NOTIFICATION_CHANNELS = ['PUSH', 'EMAIL', 'SMS'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const INTEGRATION_SOURCE_SYSTEMS = ['FHIR_R4', 'ABDM_HIP', 'EHR_WEBHOOK'] as const;
export type IntegrationSourceSystem = (typeof INTEGRATION_SOURCE_SYSTEMS)[number];

export const INTEGRATION_EVENT_STATUSES = [
  'PROCESSED',
  'DUPLICATE_IGNORED',
  'REJECTED',
] as const;
export type IntegrationEventStatus = (typeof INTEGRATION_EVENT_STATUSES)[number];

