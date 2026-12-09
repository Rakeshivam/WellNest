import { PhoneCall } from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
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
  facilityLabel = 'Clinic',
  variant = 'compact',
}: UrgentHelpBannerProps) {
  const dialEmergency = () => {
    void Linking.openURL(`tel:${emergencyPhone}`);
  };

  if (variant === 'compact') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Urgent help, call ${emergencyPhone} or ${facilityLabel}`}
        onPress={dialEmergency}
        style={({ pressed }) => [styles.compactBanner, pressed && styles.pressed]}
      >
        <View style={styles.compactRow}>
          <PhoneCall size={18} color={mobileTheme.colors.textInverse} strokeWidth={2.2} />
          <Text style={styles.compactText}>
            {`Urgent help  ·  Call ${emergencyPhone} / ${facilityLabel}`}
          </Text>
        </View>
      </Pressable>
    );
  }

  return (
    <View style={styles.expandedContainer} accessibilityRole="alert">
      <Text style={styles.expandedTitle}>For emergencies, do not send a question.</Text>
      <Text style={styles.expandedBody}>
        {`Call ${emergencyPhone} or your clinic immediately. App questions are not monitored 24/7.`}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Call emergency number ${emergencyPhone}`}
        onPress={dialEmergency}
        style={({ pressed }) => [styles.expandedButton, pressed && styles.pressed]}
      >
        <Text style={styles.expandedButtonText}>{`Call ${emergencyPhone} now`}</Text>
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
