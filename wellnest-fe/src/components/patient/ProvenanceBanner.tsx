import { Clock, FileCheck2, ShieldCheck, UserCheck } from 'lucide-react';
import { cn } from '@/lib/cn';

type ProvenanceKind = 'CONFIRMED' | 'NEEDS_REVIEW' | 'RECEIPT' | 'SELF_ENTERED';

const PROVENANCE_STYLES: Record<
  ProvenanceKind,
  { container: string; text: string; defaultLabel: string; icon: typeof ShieldCheck }
> = {
  CONFIRMED: {
    container: 'bg-[#EDF7F5]',
    text: 'text-[#0F766E]',
    defaultLabel: 'Confirmed by Care Team',
    icon: ShieldCheck,
  },
  NEEDS_REVIEW: {
    container: 'bg-[#FFF6E6]',
    text: 'text-[#885217]',
    defaultLabel: 'Imported - Needs Review',
    icon: Clock,
  },
  RECEIPT: {
    container: 'bg-[#EFF3F6]',
    text: 'text-[#526570]',
    defaultLabel: 'You Acknowledged Receipt',
    icon: FileCheck2,
  },
  SELF_ENTERED: {
    container: 'bg-[#EEF2FF]',
    text: 'text-[#3730A3]',
    defaultLabel: 'Self-Entered · Personal Tracker',
    icon: UserCheck,
  },
};

export function ProvenanceBanner({
  kind,
  label,
  className,
}: {
  kind: ProvenanceKind;
  label?: string;
  className?: string;
}) {
  const style = PROVENANCE_STYLES[kind];
  const Icon = style.icon;

  return (
    <div
      className={cn(
        'flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2',
        style.container,
        className,
      )}
    >
      <Icon className={cn('h-[18px] w-[18px] shrink-0', style.text)} aria-hidden="true" />
      <span className={cn('text-[14px] font-semibold leading-snug', style.text)}>
        {label ?? style.defaultLabel}
      </span>
    </div>
  );
}
