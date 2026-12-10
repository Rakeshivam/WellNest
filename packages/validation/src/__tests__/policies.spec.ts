import { describe, expect, it } from 'vitest';
import {
  canTransitionPlanVerification,
  evaluatePlanPublishReadiness,
  hasCaregiverScope,
  isCaregiverGrantActive,
} from '../policies.js';
import {
  normalizeOtpIdentifier,
  otpRequestSchema,
  personalRoutineCreateSchema,
  staffLoginSchema,
} from '../schemas.js';

describe('Clinical verification and caregiver safety policies', () => {
  it('blocks coordinators from directly promoting plans to CLINICIAN_CONFIRMED', () => {
    expect(canTransitionPlanVerification('IMPORTED_UNVERIFIED', 'STAFF_REVIEWED', 'COORDINATOR')).toBe(
      true,
    );
    expect(canTransitionPlanVerification('STAFF_REVIEWED', 'CLINICIAN_CONFIRMED', 'COORDINATOR')).toBe(
      false,
    );
    expect(canTransitionPlanVerification('STAFF_REVIEWED', 'CLINICIAN_CONFIRMED', 'NURSE')).toBe(
      false,
    );
    expect(canTransitionPlanVerification('STAFF_REVIEWED', 'CLINICIAN_CONFIRMED', 'CLINICIAN')).toBe(
      true,
    );
    expect(
      canTransitionPlanVerification('IMPORTED_UNVERIFIED', 'CLINICIAN_CONFIRMED', 'PHARMACIST'),
    ).toBe(true);
  });

  it('prevents publishing when medication discrepancies remain unresolved', () => {
    const blocked = evaluatePlanPublishReadiness({
      verificationState: 'CLINICIAN_CONFIRMED',
      unresolvedDiscrepancyCount: 2,
      actorRole: 'CLINICIAN',
    });
    expect(blocked.allowed).toBe(false);

    const ready = evaluatePlanPublishReadiness({
      verificationState: 'CLINICIAN_CONFIRMED',
      unresolvedDiscrepancyCount: 0,
      actorRole: 'CLINICIAN',
    });
    expect(ready.allowed).toBe(true);
  });

  it('automatically denies caregiver access on expiry, revocation, or closed episode', () => {
    const now = new Date('2026-12-08T10:00:00Z');

    const activeGrant = {
      scopes: ['VIEW_PLAN', 'VIEW_TASKS'] as const,
      expiresAt: new Date('2026-12-10T10:00:00Z'),
      revokedAt: null,
      episodeStatus: 'DISCHARGED_ACTIVE' as const,
    };
    expect(isCaregiverGrantActive(activeGrant, now)).toBe(true);
    expect(hasCaregiverScope(activeGrant, 'VIEW_PLAN', now)).toBe(true);
    expect(hasCaregiverScope(activeGrant, 'VIEW_MEDICATIONS', now)).toBe(false);

    expect(
      isCaregiverGrantActive({ ...activeGrant, revokedAt: new Date('2026-12-08T09:00:00Z') }, now),
    ).toBe(false);
    expect(isCaregiverGrantActive({ ...activeGrant, episodeStatus: 'CLOSED' }, now)).toBe(false);
    expect(
      isCaregiverGrantActive(
        { ...activeGrant, expiresAt: new Date('2026-12-08T09:59:00Z') },
        now,
      ),
    ).toBe(false);
  });

  it('requires disclaimer acceptance and valid HH:MM slots for self-entered routines', () => {
    const missingDisclaimer = personalRoutineCreateSchema.safeParse({
      kind: 'MEDICINE',
      title: 'Vitamin D3 60k IU',
      reminderTimes: ['08:00'],
      disclaimerAccepted: false,
    });
    expect(missingDisclaimer.success).toBe(false);

    const invalidTime = personalRoutineCreateSchema.safeParse({
      kind: 'MEDICINE',
      title: 'Metformin',
      reminderTimes: ['25:99'],
      disclaimerAccepted: true,
    });
    expect(invalidTime.success).toBe(false);

    const valid = personalRoutineCreateSchema.safeParse({
      kind: 'MEDICINE',
      title: 'Metformin 500mg',
      doseOrDetail: '1 tablet',
      mealTiming: 'AFTER_FOOD',
      reminderTimes: ['08:30', '20:30'],
      disclaimerAccepted: true,
    });
    expect(valid.success).toBe(true);
  });

  it('requires 6-digit MFA TOTP code for staff login', () => {
    const missingMfa = staffLoginSchema.safeParse({
      facilitySlug: 'wellnest-pilot',
      email: 'dr.rao@wellnest.local',
      password: 'strong-password',
      totpCode: '123',
    });
    expect(missingMfa.success).toBe(false);
  });

  it('validates and normalizes OTP identifiers cleanly', () => {
    expect(normalizeOtpIdentifier('9876543210', 'SMS')).toBe('+919876543210');
    expect(normalizeOtpIdentifier('+91 98765-43210', 'SMS')).toBe('+919876543210');
    expect(normalizeOtpIdentifier('Dr.Rao@Wellnest.Local', 'EMAIL')).toBe('dr.rao@wellnest.local');

    expect(otpRequestSchema.safeParse({ identifier: '076347633', channel: 'SMS' }).success).toBe(
      false,
    );
    expect(otpRequestSchema.safeParse({ identifier: 'not-an-email', channel: 'EMAIL' }).success).toBe(
      false,
    );
    expect(otpRequestSchema.safeParse({ identifier: '9876543210', channel: 'SMS' }).success).toBe(
      true,
    );
  });
});
