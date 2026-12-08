import { Link } from 'expo-router';
import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { wellnestAccessibility, wellnestColors, wellnestSpacing } from '@wellnest/design-tokens';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import { EmergencyBanner } from '@/components/ui/EmergencyBanner';
import { VerificationBadge } from '@/components/ui/VerificationBadge';
import { mobileApi } from '@/lib/api';
import { syncLocalMedicineReminders } from '@/services/notifications/localReminderScheduler';

export default function CarePlanHomeScreen() {
  const queryClient = useQueryClient();
  const { actor, isReady, signOut } = useMobileAuth();

  const routinesQuery = useQuery({
    queryKey: ['mobile-personal-routines'],
    enabled: Boolean(actor),
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/personal/routines');
      if (error || !data) throw new Error('Failed to load routines');
      return data;
    },
  });

  const episodesQuery = useQuery({
    queryKey: ['mobile-episodes'],
    enabled: Boolean(actor),
    queryFn: async () => {
      const { data, error } = await mobileApi.GET('/v1/me/episodes');
      if (error || !data) throw new Error('Failed to load episodes');
      return data.episodes;
    },
  });

  useEffect(() => {
    const items = routinesQuery.data?.items;
    if (items && items.length > 0) {
      void syncLocalMedicineReminders(items.filter((i) => i.active));
    }
  }, [routinesQuery.data]);

  const markTakenMutation = useMutation({
    mutationFn: async (params: { id: string; kind: string }) => {
      await mobileApi.POST('/v1/personal/routines/{id}/logs', {
        params: { path: { id: params.id } },
        body: {
          status: params.kind === 'MEDICINE' ? 'TAKEN' : 'COMPLETED',
          scheduledForIso: new Date().toISOString(),
        },
      });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['mobile-personal-routines'] }),
  });

  const items = routinesQuery.data?.items ?? [];
  const episodes = episodesQuery.data ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <EmergencyBanner />

      {!isReady ? (
        <Text style={styles.body}>Loading Wellnest...</Text>
      ) : !actor ? (
        <View style={styles.card}>
          <Text style={styles.heading}>Welcome to Wellnest</Text>
          <Text style={styles.body}>
            Sign up with OTP to track your daily care routine &amp; medicine reminders, or link a
            hospital discharge invite.
          </Text>
          <Link href="/(auth)/invite" style={styles.primaryLink}>
            Sign Up / Sign In
          </Link>
        </View>
      ) : (
        <>
          <View style={styles.headerRow}>
            <Text style={styles.heading}>Hi, {actor.fullName}</Text>
            <Pressable onPress={() => void signOut()} style={styles.signOutBtn}>
              <Text style={styles.signOutText}>Sign Out</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <VerificationBadge state="SELF_ENTERED" />
            <Text style={styles.sectionTitle}>My Personal Routine ({items.length})</Text>
            {items.length === 0 ? (
              <Text style={styles.body}>
                Tap the Medicines tab to add your first medicine or routine reminder.
              </Text>
            ) : (
              items.map((item) => (
                <View key={item.id} style={styles.routineRow}>
                  <View style={styles.routineInfo}>
                    <Text style={styles.routineTitle}>{item.title}</Text>
                    <Text style={styles.routineMeta}>
                      {item.reminderTimes.join(' • ')} • {item.mealTiming.replace('_', ' ')}
                    </Text>
                  </View>
                  <Pressable
                    style={styles.takenBtn}
                    onPress={() => markTakenMutation.mutate({ id: item.id, kind: item.kind })}
                  >
                    <Text style={styles.takenBtnText}>
                      {item.kind === 'MEDICINE' ? 'Taken' : 'Done'}
                    </Text>
                  </Pressable>
                </View>
              ))
            )}
          </View>

          <View style={styles.card}>
            <VerificationBadge state="CLINICIAN_CONFIRMED" />
            <Text style={styles.sectionTitle}>Hospital Care Plans ({episodes.length})</Text>
            {episodes.length === 0 ? (
              <Text style={styles.body}>No clinic discharge invites linked yet.</Text>
            ) : (
              episodes.map((ep) => (
                <View key={ep.episodeId} style={styles.episodeBox}>
                  <Text style={styles.routineTitle}>{ep.facilityName}</Text>
                  <Text style={styles.routineMeta}>
                    {ep.pathway} • Emergency: {ep.emergencyPhone}
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: wellnestSpacing.md,
    gap: wellnestSpacing.md,
    backgroundColor: wellnestColors.surface.canvas,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  signOutBtn: { padding: wellnestSpacing.sm },
  signOutText: { color: wellnestColors.brand.primary, fontWeight: '700', fontSize: 14 },
  card: {
    backgroundColor: wellnestColors.surface.card,
    borderColor: wellnestColors.border.subtle,
    borderWidth: 1,
    borderRadius: 12,
    padding: wellnestSpacing.md,
    gap: wellnestSpacing.sm,
  },
  heading: { fontSize: 20, fontWeight: '700', color: wellnestColors.text.primary },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: wellnestColors.text.primary },
  body: { fontSize: 16, lineHeight: 24, color: wellnestColors.text.secondary },
  primaryLink: {
    color: wellnestColors.brand.primary,
    fontSize: 16,
    fontWeight: '700',
    marginTop: wellnestSpacing.xs,
  },
  routineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: wellnestColors.border.subtle,
    paddingTop: wellnestSpacing.sm,
    gap: wellnestSpacing.sm,
  },
  routineInfo: { flex: 1 },
  routineTitle: { fontSize: 16, fontWeight: '700', color: wellnestColors.text.primary },
  routineMeta: { fontSize: 13, color: wellnestColors.text.muted },
  takenBtn: {
    minHeight: wellnestAccessibility.minTouchTargetPx,
    paddingHorizontal: wellnestSpacing.md,
    borderRadius: 8,
    backgroundColor: wellnestColors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  takenBtnText: { color: wellnestColors.text.inverse, fontWeight: '700', fontSize: 14 },
  episodeBox: {
    borderTopWidth: 1,
    borderTopColor: wellnestColors.border.subtle,
    paddingTop: wellnestSpacing.sm,
  },
});
