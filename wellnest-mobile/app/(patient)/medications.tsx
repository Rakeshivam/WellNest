import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { wellnestAccessibility, wellnestColors, wellnestSpacing } from '@wellnest/design-tokens';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import { VerificationBadge } from '@/components/ui/VerificationBadge';
import { mobileApi } from '@/lib/api';

export default function MedicationsScreen() {
  const queryClient = useQueryClient();
  const { actor } = useMobileAuth();
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [timeSlot, setTimeSlot] = useState('08:00');
  const [hideOnLock, setHideOnLock] = useState(true);

  const routinesQuery = useQuery({
    queryKey: ['mobile-personal-routines'],
    enabled: Boolean(actor),
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/personal/routines');
      if (error || !data) throw new Error('Failed to load medicines');
      return data.items;
    },
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const { error } = await mobileApi.POST('/v1/personal/routines', {
        body: {
          kind: 'MEDICINE',
          title: name,
          doseOrDetail: dose.trim() || undefined,
          mealTiming: 'AFTER_FOOD',
          reminderTimes: [timeSlot],
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          timezone: 'Asia/Kolkata',
          hideDetailsOnLockScreen: hideOnLock,
          disclaimerAccepted: true,
        },
      });
      if (error) throw new Error('Failed to save medicine');
    },
    onSuccess: () => {
      setName('');
      setDose('');
      void queryClient.invalidateQueries({ queryKey: ['mobile-personal-routines'] });
    },
  });

  const medicines = (routinesQuery.data ?? []).filter((i) => i.kind === 'MEDICINE');

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <VerificationBadge state="SELF_ENTERED" />
        <Text style={styles.heading}>Add Personal Medicine Reminder</Text>
        <Text style={styles.helper}>
          Self-entered reminders reflect your entries only. Always follow your doctor&apos;s
          prescription.
        </Text>

        {actor ? (
          <>
            <TextInput
              placeholder="Medicine Name (e.g. Metformin 500mg)"
              value={name}
              onChangeText={setName}
              style={styles.input}
            />
            <TextInput
              placeholder="Dose (e.g. 1 tablet after dinner)"
              value={dose}
              onChangeText={setDose}
              style={styles.input}
            />
            <TextInput
              placeholder="Reminder time HH:MM (e.g. 08:00)"
              value={timeSlot}
              onChangeText={setTimeSlot}
              style={styles.input}
            />
            <Pressable
              style={styles.privacyToggle}
              onPress={() => setHideOnLock((prev) => !prev)}
            >
              <Text style={styles.privacyText}>
                {hideOnLock ? '✓ Lock-screen private (recommended)' : 'Show medicine name on lock screen'}
              </Text>
            </Pressable>
            <Pressable
              style={styles.primaryBtn}
              disabled={addMutation.isPending || name.trim().length < 2}
              onPress={() => addMutation.mutate()}
            >
              <Text style={styles.primaryBtnText}>
                {addMutation.isPending ? 'Saving...' : 'Save Medicine & Reminder'}
              </Text>
            </Pressable>
          </>
        ) : (
          <Text style={styles.helper}>Sign in on the Care Plan tab to save medicines.</Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Saved Medicine Reminders ({medicines.length})</Text>
        {medicines.map((med) => (
          <View key={med.id} style={styles.medRow}>
            <Text style={styles.medTitle}>{med.title}</Text>
            <Text style={styles.helper}>
              {med.doseOrDetail ?? 'No dose note'} • {med.reminderTimes.join(', ')}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: wellnestSpacing.md,
    gap: wellnestSpacing.md,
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
  heading: { fontSize: 19, fontWeight: '700', color: wellnestColors.text.primary },
  helper: { fontSize: 14, lineHeight: 20, color: wellnestColors.text.secondary },
  input: {
    minHeight: wellnestAccessibility.minTouchTargetPx,
    borderWidth: 1,
    borderColor: wellnestColors.border.default,
    borderRadius: 8,
    paddingHorizontal: wellnestSpacing.md,
    fontSize: 16,
  },
  privacyToggle: {
    paddingVertical: wellnestSpacing.xs,
  },
  privacyText: { fontSize: 14, fontWeight: '600', color: wellnestColors.brand.primary },
  primaryBtn: {
    minHeight: wellnestAccessibility.minTouchTargetPx,
    borderRadius: 8,
    backgroundColor: wellnestColors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: wellnestColors.text.inverse, fontSize: 16, fontWeight: '700' },
  medRow: {
    borderTopWidth: 1,
    borderTopColor: wellnestColors.border.subtle,
    paddingTop: wellnestSpacing.sm,
  },
  medTitle: { fontSize: 16, fontWeight: '700', color: wellnestColors.text.primary },
});
