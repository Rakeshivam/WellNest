import type {
  CaregiverScope,
  EpisodeStatus,
  StaffRole,
  VerificationState,
} from './enums.js';

const CLINICAL_SIGN_OFF_ROLES: ReadonlySet<StaffRole> = new Set(['CLINICIAN', 'PHARMACIST']);
const DRAFT_REVIEW_ROLES: ReadonlySet<StaffRole> = new Set([
  'COORDINATOR',
  'NURSE',
  'PHARMACIST',
  'CLINICIAN',
]);

export interface CaregiverGrantPolicySubject {
  readonly scopes: readonly CaregiverScope[];
  readonly expiresAt: Date | null;
  readonly revokedAt: Date | null;
  readonly episodeStatus: EpisodeStatus;
}

export interface PublishReadinessCheck {
  readonly allowed: boolean;
  readonly reason?: string;
}

/**
 * Enforces the clinical safety rule that coordinators/nurses may mark drafts
 * as STAFF_REVIEWED, whereas only an authorized clinician or pharmacist may
 * promote content to CLINICIAN_CONFIRMED.
 */
export function canTransitionPlanVerification(
  from: VerificationState,
  to: VerificationState,
  actorRole: StaffRole,
): boolean {
  if (from === to) return false;

  if (from === 'IMPORTED_UNVERIFIED' && to === 'STAFF_REVIEWED') {
    return DRAFT_REVIEW_ROLES.has(actorRole);
  }

  if (
    (from === 'IMPORTED_UNVERIFIED' || from === 'STAFF_REVIEWED') &&
    to === 'CLINICIAN_CONFIRMED'
  ) {
    return CLINICAL_SIGN_OFF_ROLES.has(actorRole);
  }

  return false;
}

/**
 * Prevents publishing an unconfirmed plan or a plan containing unresolved
 * medication discrepancies to a patient.
 */
export function evaluatePlanPublishReadiness(params: {
  readonly verificationState: VerificationState;
  readonly unresolvedDiscrepancyCount: number;
  readonly actorRole: StaffRole;
}): PublishReadinessCheck {
  if (!CLINICAL_SIGN_OFF_ROLES.has(params.actorRole)) {
    return {
      allowed: false,
      reason: 'Only an authorized clinician or pharmacist may publish a care plan snapshot.',
    };
  }

  if (params.verificationState !== 'CLINICIAN_CONFIRMED') {
    return {
      allowed: false,
      reason: 'Care plan must reach CLINICIAN_CONFIRMED state before publication.',
    };
  }

  if (params.unresolvedDiscrepancyCount > 0) {
    return {
      allowed: false,
      reason: 'All medication discrepancies must be resolved before publishing.',
    };
  }

  return { allowed: true };
}

export function isCaregiverGrantActive(
  grant: CaregiverGrantPolicySubject,
  now: Date = new Date(),
): boolean {
  if (grant.revokedAt !== null) return false;
  if (grant.episodeStatus === 'CLOSED' || grant.episodeStatus === 'CANCELLED') return false;
  if (grant.expiresAt !== null && grant.expiresAt.getTime() <= now.getTime()) return false;
  return true;
}

export function hasCaregiverScope(
  grant: CaregiverGrantPolicySubject,
  requiredScope: CaregiverScope,
  now: Date = new Date(),
): boolean {
  return isCaregiverGrantActive(grant, now) && grant.scopes.includes(requiredScope);
}
