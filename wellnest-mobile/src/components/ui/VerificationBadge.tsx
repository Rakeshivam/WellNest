import { StyleSheet, Text, View } from 'react-native';
import { wellnestColors } from '@wellnest/design-tokens';
import { getVerificationBadgeLabel, useMobileI18n } from '@/lib/i18n';
import { mobileTheme } from '@/theme/tokens';

export type VerificationBadgeState = keyof typeof wellnestColors.verification;

const BADGE_PALETTE: Record<VerificationBadgeState, { bg: string; border: string; text: string }> = {
  CLINICIAN_CONFIRMED: {
    bg: mobileTheme.colors.mint,
    border: mobileTheme.colors.mintBorder,
    text: mobileTheme.colors.teal,
  },
  STAFF_REVIEWED: {
    bg: '#EFF6FF',
    border: '#BFDBFE',
    text: '#1E40AF',
  },
  IMPORTED_UNVERIFIED: {
    bg: mobileTheme.colors.peach,
    border: '#F3C7B8',
    text: mobileTheme.colors.amberText,
  },
  DISCREPANCY_FLAGGED: {
    bg: mobileTheme.colors.crimsonSoft,
    border: mobileTheme.colors.crimsonBorder,
    text: mobileTheme.colors.crimson,
  },
  PATIENT_ACKNOWLEDGED: {
    bg: mobileTheme.colors.surfaceMuted,
    border: mobileTheme.colors.border,
    text: mobileTheme.colors.textMuted,
  },
  SELF_ENTERED: {
    bg: '#EEF2FF',
    border: '#C7D2FE',
    text: '#3730A3',
  },
};

export function VerificationBadge({
  state,
  labelOverride,
  verifierRole,
}: {
  readonly state: VerificationBadgeState;
  readonly labelOverride?: string;
  readonly verifierRole?: string | null;
}) {
  const { lang } = useMobileI18n();
  const token = BADGE_PALETTE[state];
  const labelText = labelOverride ?? getVerificationBadgeLabel(state, lang, verifierRole);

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
      <Text style={[styles.label, { color: token.text }]}>{labelText}</Text>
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
