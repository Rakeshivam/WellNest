import { StyleSheet, Text, View } from 'react-native';
import { wellnestColors, wellnestSpacing } from '@wellnest/design-tokens';

export function VerificationBadge({
  state,
}: {
  state: keyof typeof wellnestColors.verification;
}) {
  const token = wellnestColors.verification[state];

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
      <Text style={[styles.label, { color: token.text }]}>{token.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: wellnestSpacing.sm + 4,
    paddingVertical: wellnestSpacing.xs + 1,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
});
