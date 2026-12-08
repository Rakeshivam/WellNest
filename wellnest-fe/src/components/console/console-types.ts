export type ConsoleTab = 'QUEUE' | 'EDITOR' | 'MEDS' | 'QUESTIONS' | 'GOVERNANCE';

export interface ConsoleDirectory {
  readonly facility: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly emergencyPhone: string;
    readonly afterHoursRoute: string;
  };
  readonly careTeams: readonly {
    readonly id: string;
    readonly name: string;
    readonly pathway: string;
    readonly escalationEmail?: string | null;
  }[];
  readonly staffMembers: readonly {
    readonly id: string;
    readonly displayName: string;
    readonly role: string;
    readonly email?: string | null;
    readonly status: string;
  }[];
}

export interface ConsoleEpisodeItem {
  readonly episodeId: string;
  readonly externalPatientRef: string;
  readonly identityVerificationState: string;
  readonly encounterRef: string;
  readonly pathway: string;
  readonly status: string;
  readonly careTeamName?: string | null;
  readonly assignedStaffId?: string | null;
  readonly assignedStaffName?: string | null;
  readonly patientLinked: boolean;
  readonly startedAt: string;
  readonly latestVersionId?: string | null;
  readonly latestVersionNumber?: number | null;
  readonly latestVerificationState?: string | null;
  readonly latestDraftPendingPublish: boolean;
  readonly publishedVersionNumber?: number | null;
  readonly publishedAt?: string | null;
  readonly acknowledgementStatus?: string | null;
  readonly acknowledgedAt?: string | null;
  readonly openDiscrepancies: number;
  readonly openQuestionsCount: number;
  readonly earliestQuestionDueAt?: string | null;
}

export interface ConsoleQuestionItem {
  readonly id: string;
  readonly episodeId: string;
  readonly externalPatientRef: string;
  readonly identityVerificationState: string;
  readonly encounterRef: string;
  readonly pathway: string;
  readonly category: string;
  readonly messageText: string;
  readonly queueId: string;
  readonly priority: string;
  readonly status: string;
  readonly submittedByRole: string;
  readonly assignedTeamId?: string | null;
  readonly assignedTeamName?: string | null;
  readonly assignedStaffId?: string | null;
  readonly assignedStaffName?: string | null;
  readonly assignedStaffRole?: string | null;
  readonly internalNotes: readonly {
    readonly actorName: string;
    readonly note: string;
    readonly createdAt: string;
  }[];
  readonly responseText?: string | null;
  readonly respondedByName?: string | null;
  readonly responseDueAt: string;
  readonly respondedAt?: string | null;
  readonly createdAt: string;
}

export interface PlanVersionDiffRow {
  readonly key: string;
  readonly title: string;
  readonly sourceRef: string;
  readonly beforeText: string;
  readonly afterText: string;
}

export function formatUtcDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = months[date.getUTCMonth()] ?? 'Jan';
  return `${day} ${month} · ${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}`;
}

export function formatUtcFullDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = months[date.getUTCMonth()] ?? 'Jan';
  const year = date.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

export function formatUtcTimeOnly(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}:${String(date.getUTCSeconds()).padStart(2, '0')}`;
}

export function formatSlaCountdown(dueIso: string, nowMs: number): { label: string; isUrgent: boolean } {
  const diffMs = new Date(dueIso).getTime() - nowMs;
  if (Number.isNaN(diffMs)) return { label: '—', isUrgent: false };
  const clampedSec = Math.max(0, Math.floor(diffMs / 1000));
  const hours = String(Math.floor(clampedSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((clampedSec % 3600) / 60)).padStart(2, '0');
  const secs = String(clampedSec % 60).padStart(2, '0');
  return {
    label: diffMs <= 0 ? 'OVERDUE' : `${hours}:${mins}:${secs}`,
    isUrgent: diffMs <= 30 * 60 * 1000,
  };
}

export function abbreviateHash(hash: string): string {
  if (hash.length <= 14) return hash;
  return `${hash.slice(0, 8)}…${hash.slice(-4)}`;
}

export function formatStaffRoleLabel(role?: string | null): string {
  if (!role) return 'Staff';
  const map: Record<string, string> = {
    CLINICIAN: 'Clinician',
    PHARMACIST: 'Pharmacist',
    FACILITY_ADMIN: 'Admin',
    SYSTEM_ADMIN: 'System Admin',
    COORDINATOR: 'Coordinator',
    NURSE: 'Registered Nurse',
  };
  return map[role] ?? role;
}
