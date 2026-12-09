import { StyleSheet, Text, View } from 'react-native';
import { wellnestColors } from '@wellnest/design-tokens';
import { mobileTheme } from '@/theme/tokens';

export type VerificationBadgeState = keyof typeof wellnestColors.verification;

const BADGE_PALETTE: Record<
  VerificationBadgeState,
  { bg: string; border: string; text: string; defaultLabel: string }
> = {
  CLINICIAN_CONFIRMED: {
    bg: mobileTheme.colors.mint,
    border: mobileTheme.colors.mintBorder,
    text: mobileTheme.colors.teal,
    defaultLabel: 'Confirmed by Care Team',
  },
  STAFF_REVIEWED: {
    bg: '#EFF6FF',
    border: '#BFDBFE',
    text: '#1E40AF',
    defaultLabel: 'Reviewed by staff',
  },
  IMPORTED_UNVERIFIED: {
    bg: mobileTheme.colors.peach,
    border: '#F3C7B8',
    text: mobileTheme.colors.amberText,
    defaultLabel: 'Imported - Needs Review',
  },
  DISCREPANCY_FLAGGED: {
    bg: mobileTheme.colors.crimsonSoft,
    border: mobileTheme.colors.crimsonBorder,
    text: mobileTheme.colors.crimson,
    defaultLabel: 'Discrepancy flagged',
  },
  PATIENT_ACKNOWLEDGED: {
    bg: mobileTheme.colors.surfaceMuted,
    border: mobileTheme.colors.border,
    text: mobileTheme.colors.textMuted,
    defaultLabel: 'Receipt Acknowledged',
  },
  SELF_ENTERED: {
    bg: '#EEF2FF',
    border: '#C7D2FE',
    text: '#3730A3',
    defaultLabel: 'Self-Entered · Personal',
  },
};

export function VerificationBadge({
  state,
  labelOverride,
}: {
  readonly state: VerificationBadgeState;
  readonly labelOverride?: string;
}) {
  const token = BADGE_PALETTE[state];

  return (
    <View
      accessibilityRole="text"
      style={[
        styles.badge,
        {
          backgroundColor: token.bg,
          borderColor: token.border,
        },
      ]}
    >
      <Text style={[styles.label, { color: token.text }]}>{labelOverride ?? token.defaultLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  label: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
  },
});
