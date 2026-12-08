import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { wellnestAccessibility, wellnestColors, wellnestSpacing } from '@wellnest/design-tokens';

export interface EmergencyBannerProps {
  emergencyPhone?: string;
}

export function EmergencyBanner({ emergencyPhone = '108' }: EmergencyBannerProps) {
  return (
    <View style={styles.container} accessibilityRole="alert">
      <Text style={styles.title}>Urgent symptoms? Do not wait for an app reply.</Text>
      <Text style={styles.body}>
        For chest pain, severe bleeding, or difficulty breathing, call immediately.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Call emergency number ${emergencyPhone}`}
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        onPress={() => void Linking.openURL(`tel:${emergencyPhone}`)}
      >
        <Text style={styles.buttonText}>Call {emergencyPhone}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: wellnestColors.emergency.background,
    borderColor: wellnestColors.emergency.border,
    borderLeftWidth: 4,
    borderRadius: 10,
    padding: wellnestSpacing.md,
    gap: wellnestSpacing.xs,
  },
  title: {
    color: wellnestColors.emergency.text,
    fontSize: 15,
    fontWeight: '700',
  },
  body: {
    color: wellnestColors.emergency.text,
    fontSize: 14,
    lineHeight: 20,
  },
  button: {
    marginTop: wellnestSpacing.xs,
    minHeight: wellnestAccessibility.minTouchTargetPx,
    backgroundColor: wellnestColors.emergency.solid,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wellnestSpacing.md,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: wellnestColors.text.inverse,
    fontSize: 15,
    fontWeight: '700',
  },
});
