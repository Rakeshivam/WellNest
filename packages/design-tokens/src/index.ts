/**
 * Calm, WCAG 2.1 AA high-contrast healthcare palette shared between web and mobile.
 * Aligned directly with the Wellnest Figma design system across landing, auth,
 * and patient portal surfaces.
 */
export const wellnestColors = {
  brand: {
    primary: '#0F4C5C',
    primaryHover: '#0B3A47',
    primaryMuted: '#CCFBF1',
    accent: '#0F766E',
    mintSoft: '#EFF7F5',
    mintCard: '#EAF7F3',
    mintGlow: '#A8F0D6',
  },
  surface: {
    canvas: '#F8FAFC',
    card: '#FFFFFF',
    subtle: '#F1F5F9',
    mutedAlt: '#F3F7F7',
    receipt: '#EFF3F6',
    dark: '#0F172A',
  },
  text: {
    primary: '#0F172A',
    clinical: '#18343D',
    secondary: '#475569',
    slate: '#526570',
    muted: '#526471',
    inverse: '#FFFFFF',
  },
  border: {
    default: '#DCE5E9',
    subtle: '#DDE5EB',
    input: '#A2B3C0',
    outlineButton: '#71868F',
    mint: '#D0E2DE',
    focus: '#0F766E',
  },
  emergency: {
    background: '#FFF5F6',
    border: '#E6ACB6',
    text: '#9F2940',
    solid: '#9F2940',
  },
  verification: {
    CLINICIAN_CONFIRMED: {
      bg: '#EDF7F5',
      border: '#0F766E',
      text: '#0F766E',
      label: 'Confirmed by Care Team',
    },
    STAFF_REVIEWED: {
      bg: '#EFF6FF',
      border: '#1D4ED8',
      text: '#1E40AF',
      label: 'Reviewed by staff — awaiting clinician sign-off',
    },
    IMPORTED_UNVERIFIED: {
      bg: '#FFF6E6',
      border: '#E8C78B',
      text: '#885217',
      label: 'Imported - Needs Review',
    },
    DISCREPANCY_FLAGGED: {
      bg: '#FFF5F6',
      border: '#E6ACB6',
      text: '#9F2940',
      label: 'Discrepancy flagged — do not self-adjust',
    },
    PATIENT_ACKNOWLEDGED: {
      bg: '#EFF3F6',
      border: '#DCE5E9',
      text: '#526570',
      label: 'You Acknowledged Receipt',
    },
    SELF_ENTERED: {
      bg: '#EEF2FF',
      border: '#4338CA',
      text: '#3730A3',
      label: 'Self-Entered • Personal Tracker',
    },
  },
} as const;

export const wellnestTypography = {
  headingFont: 'Plus Jakarta Sans',
  bodyFont: 'Inter',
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
