import { cn } from '@/lib/cn';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}

/**
 * Accessible WCAG 2.1 AA toggle switch aligned with Figma consent and reminder toggles.
 */
export function ToggleSwitch({ checked, onChange, label, disabled = false }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[26px] w-[44px] shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-[#0F766E]' : 'bg-[#CBD5E1]',
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-[20px] w-[20px] rounded-full bg-white shadow-xs transition-transform',
          checked ? 'translate-x-[19px]' : 'translate-x-[1px]',
        )}
      />
    </button>
  );
}
