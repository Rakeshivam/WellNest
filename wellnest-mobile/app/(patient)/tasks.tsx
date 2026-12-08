import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { wellnestColors, wellnestSpacing } from '@wellnest/design-tokens';

export default function TasksScreen() {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.heading}>Recovery Tasks &amp; Appointments</Text>
        <Text style={styles.body}>
          Personal recovery tasks can be checked off here. Clinical follow-ups track staff
          confirmation separately.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: wellnestSpacing.md,
    backgroundColor: wellnestColors.surface.canvas,
  },
  card: {
    backgroundColor: wellnestColors.surface.card,
    borderColor: wellnestColors.border.subtle,
    borderWidth: 1,
    borderRadius: 12,
    padding: wellnestSpacing.md,
    gap: wellnestSpacing.sm,
  },
  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: wellnestColors.text.primary,
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    color: wellnestColors.text.secondary,
  },
});
