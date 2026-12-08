/**
 * Calm, WCAG 2.1 AA high-contrast healthcare palette shared between web and mobile.
 * Verification statuses use explicit semantic wording + distinct palettes instead of
 * ambiguous green checkmarks.
 */
export const wellnestColors = {
  brand: {
    primary: '#0F4C5C',
    primaryHover: '#0B3A47',
    primaryMuted: '#CCFBF1',
    accent: '#0F766E',
  },
  surface: {
    canvas: '#F8FAFC',
    card: '#FFFFFF',
    subtle: '#F1F5F9',
    dark: '#0F172A',
  },
  text: {
    primary: '#0F172A',
    secondary: '#334155',
    muted: '#64748B',
    inverse: '#FFFFFF',
  },
  border: {
    default: '#CBD5E1',
    subtle: '#E2E8F0',
    focus: '#0284C7',
  },
  emergency: {
    background: '#FEF2F2',
    border: '#DC2626',
    text: '#991B1B',
    solid: '#B91C1C',
  },
  verification: {
    CLINICIAN_CONFIRMED: {
      bg: '#F0FDFA',
      border: '#0F766E',
      text: '#115E59',
      label: 'Confirmed by care team',
    },
    STAFF_REVIEWED: {
      bg: '#EFF6FF',
      border: '#1D4ED8',
      text: '#1E40AF',
      label: 'Reviewed by staff — awaiting clinician sign-off',
    },
    IMPORTED_UNVERIFIED: {
      bg: '#FFFBEB',
      border: '#D97706',
      text: '#92400E',
      label: 'Imported — needs clinical review',
    },
    DISCREPANCY_FLAGGED: {
      bg: '#FEF2F2',
      border: '#DC2626',
      text: '#991B1B',
      label: 'Discrepancy flagged — do not self-adjust',
    },
    PATIENT_ACKNOWLEDGED: {
      bg: '#F1F5F9',
      border: '#475569',
      text: '#1E293B',
      label: 'You acknowledged receipt',
    },
    SELF_ENTERED: {
      bg: '#EEF2FF',
      border: '#4338CA',
      text: '#3730A3',
      label: 'Self-entered • Personal tracker',
    },
  },
} as const;

export const wellnestAccessibility = {
  minTouchTargetPx: 48,
  maxSupportedFontScale: 2.0,
  baseLineHeightRatio: 1.5,
} as const;

export const wellnestSpacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;
