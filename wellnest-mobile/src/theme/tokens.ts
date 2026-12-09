import { wellnestAccessibility, wellnestColors, wellnestSpacing } from '@wellnest/design-tokens';
import doctorPortrait from '../../assets/images/doctor-portrait.png';
import familyRecovery from '../../assets/images/family-recovery.png';
import journalRecovery from '../../assets/images/journal-recovery.png';
import medicineEditorial from '../../assets/images/medicine-editorial.png';

/**
 * Shared mobile visual tokens aligned with Wellnest clinical accessibility and
 * high-contrast paper-and-forest palette standards.
 */
export const mobileTheme = {
  colors: {
    canvas: '#F8F5ED',
    surfaceCard: '#FFFFFF',
    surfaceSubtle: '#F3F1EA',
    surfaceMuted: '#EFF3F6',
    navy: '#132641',
    navyGradientStart: '#132641',
    navyGradientEnd: '#223D58',
    teal: '#235D50',
    tealDark: '#19453B',
    mint: '#D9F2E5',
    mintBorder: '#B9E2CD',
    peach: '#FBE5DE',
    peachButton: '#F2B49A',
    amberText: '#805216',
    crimson: '#96382E',
    crimsonSoft: '#FFF5F6',
    crimsonBorder: '#E6ACB6',
    textPrimary: '#132641',
    textBody: '#192D44',
    textMuted: '#536576',
    textInverse: '#FFFFFF',
    border: '#DDE4DF',
    borderStrong: '#C5D0C9',
    switchOffTrack: '#E6E0E9',
    switchOffBorder: '#79747E',
  },
  fonts: {
    headingBold: 'PlusJakartaSans_700Bold',
    headingSemiBold: 'PlusJakartaSans_600SemiBold',
    bodyRegular: 'Inter_400Regular',
    bodyMedium: 'Inter_500Medium',
    bodySemiBold: 'Inter_600SemiBold',
  },
  radii: {
    sm: 10,
    md: 12,
    lg: 16,
    pill: 999,
  },
  spacing: {
    ...wellnestSpacing,
    screenHorizontal: 20,
    cardPadding: 14,
  },
  accessibility: wellnestAccessibility,
  sharedPalette: wellnestColors,
} as const;

export const careMedia = {
  familyRecovery,
  medicineEditorial,
  doctorPortrait,
  journalRecovery,
};
