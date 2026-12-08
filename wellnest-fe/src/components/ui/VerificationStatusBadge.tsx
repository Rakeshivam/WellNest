import { wellnestColors } from '@wellnest/design-tokens';
import { AlertTriangle, CheckCircle2, Clock, FileWarning, UserCheck } from 'lucide-react';

export type VerificationBadgeState = keyof typeof wellnestColors.verification;

const STATE_ICONS: Record<VerificationBadgeState, typeof CheckCircle2> = {
  CLINICIAN_CONFIRMED: CheckCircle2,
  STAFF_REVIEWED: Clock,
  IMPORTED_UNVERIFIED: FileWarning,
  DISCREPANCY_FLAGGED: AlertTriangle,
  PATIENT_ACKNOWLEDGED: CheckCircle2,
  SELF_ENTERED: UserCheck,
};

export function VerificationStatusBadge({ state }: { state: VerificationBadgeState }) {
  const token = wellnestColors.verification[state];
  const Icon = STATE_ICONS[state];

  return (
    <span
      role="status"
      style={{
        backgroundColor: token.bg,
        borderColor: token.border,
        color: token.text,
      }}
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{token.label}</span>
    </span>
  );
}
