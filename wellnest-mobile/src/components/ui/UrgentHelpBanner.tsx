import { PhoneCall } from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useMobileI18n } from '@/lib/i18n';
import { mobileTheme } from '@/theme/tokens';

export interface UrgentHelpBannerProps {
  readonly emergencyPhone?: string;
  readonly facilityLabel?: string;
  readonly variant?: 'compact' | 'expanded';
}

/**
 * High-contrast emergency callout reminding users not to rely on app messaging for urgent symptoms.
 */
export function UrgentHelpBanner({
  emergencyPhone = '108',
  facilityLabel,
  variant = 'compact',
}: UrgentHelpBannerProps) {
  const { lang, copy } = useMobileI18n();
  const safeFacility = facilityLabel ?? copy.common.clinicDefault;
  const dialEmergency = () => {
    void Linking.openURL(`tel:${emergencyPhone}`);
  };

  if (variant === 'compact') {
    const callPhrase =
      lang === 'hi'
        ? `${copy.common.urgentHelpCompact} · ${emergencyPhone} / ${safeFacility} पर कॉल करें`
        : `${copy.common.urgentHelpCompact} · Call ${emergencyPhone} / ${safeFacility}`;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={callPhrase}
        onPress={dialEmergency}
        style={({ pressed }) => [styles.compactBanner, pressed && styles.pressed]}
      >
        <View style={styles.compactRow}>
          <PhoneCall size={18} color={mobileTheme.colors.textInverse} strokeWidth={2.2} />
          <Text style={styles.compactText}>{callPhrase}</Text>
        </View>
      </Pressable>
    );
  }

  const expandedBody =
    lang === 'hi'
      ? `आपात स्थिति में तुरंत ${emergencyPhone} या अपने अस्पताल से बात करें। ऐप के सवाल 24 घंटे देखे नहीं जाते।`
      : `Call ${emergencyPhone} or your clinic immediately. App questions are not monitored 24/7.`;
  const buttonLabel =
    lang === 'hi'
      ? `${emergencyPhone} पर अभी कॉल करें`
      : `Call ${emergencyPhone} now`;

  return (
    <View style={styles.expandedContainer} accessibilityRole="alert">
      <Text style={styles.expandedTitle}>{copy.common.emergencyTitle}</Text>
      <Text style={styles.expandedBody}>{expandedBody}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={buttonLabel}
        onPress={dialEmergency}
        style={({ pressed }) => [styles.expandedButton, pressed && styles.pressed]}
      >
        <Text style={styles.expandedButtonText}>{buttonLabel}</Text>
      </Pressable>
    </View>
  );
}

export { UrgentHelpBanner as EmergencyBanner };

const styles = StyleSheet.create({
  compactBanner: {
    backgroundColor: mobileTheme.colors.crimson,
    borderRadius: mobileTheme.radii.lg,
    minHeight: mobileTheme.accessibility.minTouchTargetPx,
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  compactText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 20,
    color: mobileTheme.colors.textInverse,
    flexShrink: 1,
  },
  expandedContainer: {
    backgroundColor: mobileTheme.colors.crimsonSoft,
    borderColor: mobileTheme.colors.crimsonBorder,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderRadius: mobileTheme.radii.lg,
    padding: 14,
    gap: 6,
  },
  expandedTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 20,
    color: mobileTheme.colors.crimson,
  },
  expandedBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.crimson,
  },
  expandedButton: {
    marginTop: 4,
    minHeight: mobileTheme.accessibility.minTouchTargetPx,
    backgroundColor: mobileTheme.colors.crimson,
    borderRadius: mobileTheme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  expandedButtonText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.textInverse,
  },
  pressed: {
    opacity: 0.85,
  },
});
