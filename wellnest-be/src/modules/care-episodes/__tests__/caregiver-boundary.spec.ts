import { describe, expect, it } from 'vitest';
import {
  canTransitionPlanVerification,
  evaluatePlanPublishReadiness,
  hasCaregiverScope,
} from '@wellnest/validation';

describe('Clinical safety & caregiver ABAC boundaries', () => {
  it('enforces Exclude Meds for caregiver grants lacking VIEW_MEDICATIONS', () => {
    const grant = {
      scopes: ['VIEW_PLAN', 'VIEW_TASKS'] as const,
      expiresAt: new Date(Date.now() + 86_400_000),
      revokedAt: null,
      episodeStatus: 'DISCHARGED_ACTIVE' as const,
    };

    expect(hasCaregiverScope(grant, 'VIEW_PLAN')).toBe(true);
    expect(hasCaregiverScope(grant, 'VIEW_TASKS')).toBe(true);
    expect(hasCaregiverScope(grant, 'VIEW_MEDICATIONS')).toBe(false);
  });

  it('immediately revokes caregiver access when episode closes or grant expires', () => {
    const closedGrant = {
      scopes: ['VIEW_PLAN', 'VIEW_MEDICATIONS'] as const,
      expiresAt: new Date(Date.now() + 86_400_000),
      revokedAt: null,
      episodeStatus: 'CLOSED' as const,
    };
    expect(hasCaregiverScope(closedGrant, 'VIEW_PLAN')).toBe(false);

    const expiredGrant = {
      scopes: ['VIEW_PLAN'] as const,
      expiresAt: new Date(Date.now() - 1_000),
      revokedAt: null,
      episodeStatus: 'DISCHARGED_ACTIVE' as const,
    };
    expect(hasCaregiverScope(expiredGrant, 'VIEW_PLAN')).toBe(false);
  });

  it('prevents coordinators from publishing plans or publishing with open med discrepancies', () => {
    expect(canTransitionPlanVerification('IMPORTED_UNVERIFIED', 'STAFF_REVIEWED', 'COORDINATOR')).toBe(true);
    expect(canTransitionPlanVerification('STAFF_REVIEWED', 'CLINICIAN_CONFIRMED', 'COORDINATOR')).toBe(false);
    expect(canTransitionPlanVerification('STAFF_REVIEWED', 'CLINICIAN_CONFIRMED', 'CLINICIAN')).toBe(true);

    const blocked = evaluatePlanPublishReadiness({
      verificationState: 'CLINICIAN_CONFIRMED',
      unresolvedDiscrepancyCount: 1,
      actorRole: 'CLINICIAN',
    });
    expect(blocked.allowed).toBe(false);
  });
});
