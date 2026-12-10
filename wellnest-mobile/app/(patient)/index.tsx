import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { Bookmark, Calendar, Heart, Users } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import {
  ActionListRow,
  PageIntro,
  WellnestButton,
  WellnestCard,
} from '@/components/ui/Controls';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { UrgentHelpBanner } from '@/components/ui/UrgentHelpBanner';
import { VerificationBadge } from '@/components/ui/VerificationBadge';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { mobileApi } from '@/lib/api';
import { formatRecoveryHeaderLabel, getRecoveryDayLabel } from '@/lib/dateUtils';
import { makeIdempotencyKey } from '@/lib/idempotency';
import {
  useEpisodeCarePlanQuery,
  useEpisodeTasksQuery,
  useEpisodeVersionDiffQuery,
  useMyEpisodesQuery,
  usePersonalRoutinesQuery,
  useSharedEpisodesQuery,
} from '@/lib/queries';
import { syncLocalMedicineReminders } from '@/services/notifications/localReminderScheduler';
import { exportCarePlanPdfSummary } from '@/services/pdf/carePlanPdfExport';
import { careMedia, mobileTheme } from '@/theme/tokens';

/**
 * Primary recovery overview combining personal daily medicine routines with
 * clinician-confirmed discharge instructions and urgent care pathways.
 */
export default function HomeDashboardScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    actor,
    isReady,
    selectedEpisodeId,
    setSelectedEpisodeId,
    privacyPrefs,
  } = useMobileAuth();

  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const [ackFeedback, setAckFeedback] = useState<string | null>(null);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  const myEpisodesQuery = useMyEpisodesQuery(Boolean(actor));
  const sharedEpisodesQuery = useSharedEpisodesQuery(Boolean(actor));
  const routinesQuery = usePersonalRoutinesQuery(Boolean(actor));

  const combinedEpisodes = useMemo(() => {
    const owned = (myEpisodesQuery.data ?? []).map((ep) => ({
      episodeId: ep.episodeId,
      facilityName: ep.facilityName,
      pathway: ep.pathway,
      emergencyPhone: ep.emergencyPhone,
      startedAt: ep.startedAt,
      accessRole: 'PATIENT' as const,
    }));
    const shared = (sharedEpisodesQuery.data ?? []).map((ep) => ({
      episodeId: ep.episodeId,
      facilityName: ep.facilityName,
      pathway: ep.pathway,
      emergencyPhone: ep.emergencyPhone,
      startedAt: undefined,
      accessRole: 'CAREGIVER' as const,
    }));
    return [...owned, ...shared];
  }, [myEpisodesQuery.data, sharedEpisodesQuery.data]);

  const activeEpisode = useMemo(() => {
    if (selectedEpisodeId) {
      const found = combinedEpisodes.find((item) => item.episodeId === selectedEpisodeId);
      if (found) return found;
    }
    return combinedEpisodes[0] ?? null;
  }, [combinedEpisodes, selectedEpisodeId]);

  const carePlanQuery = useEpisodeCarePlanQuery(activeEpisode?.episodeId ?? null);
  const tasksQuery = useEpisodeTasksQuery(activeEpisode?.episodeId ?? null);
  const versionDiffQuery = useEpisodeVersionDiffQuery(activeEpisode?.episodeId ?? null);

  useEffect(() => {
    if (routinesQuery.data?.items && actor) {
      void syncLocalMedicineReminders(
        routinesQuery.data.items.filter((item) => item.active).map((item) => ({
          id: item.id,
          title: item.title,
          doseOrDetail: item.doseOrDetail,
          reminderTimes: item.reminderTimes,
          hideDetailsOnLockScreen:
            privacyPrefs.privateNotifications || item.hideDetailsOnLockScreen,
        })),
      );
    }
  }, [actor, privacyPrefs.privateNotifications, routinesQuery.data?.items]);

  const acknowledgeMutation = useMutation({
    mutationFn: async () => {
      const planVersionId = carePlanQuery.data?.liveData?.currentVersion?.id;
      if (!activeEpisode || !planVersionId) {
        throw new Error('No live care plan version available to acknowledge.');
      }
      const { data, error } = await mobileApi.POST('/v1/episodes/{id}/acknowledgements', {
        params: { path: { id: activeEpisode.episodeId } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
        body: {
          planVersionId,
          status: 'UNDERSTOOD',
        },
      });
      if (error || !data) throw new Error('Could not save acknowledgement.');
      return data;
    },
    onSuccess: async () => {
      setAckFeedback('Receipt acknowledged and recorded in your care audit trail.');
      await queryClient.invalidateQueries({
        queryKey: ['mobile-episode-care-plan', activeEpisode?.episodeId],
      });
    },
    onError: (err: Error) => setAckFeedback(err.message),
  });

  const pdfMutation = useMutation({
    mutationFn: async () => {
      if (!activeEpisode) {
        throw new Error('Select a linked care plan first.');
      }
      return exportCarePlanPdfSummary({
        episodeId: activeEpisode.episodeId,
        versionNumber: currentVersion?.versionNumber ?? cachedPlan?.versionNumber ?? 1,
        facilityLabel,
      });
    },
    onSuccess: (result) => setPdfFeedback(result.statusMessage),
    onError: (err: Error) => setPdfFeedback(err.message),
  });

  if (isReady && !actor) {
    return <Redirect href="/(auth)/invite" />;
  }

  const firstName = actor?.fullName.split(' ')[0] ?? 'there';
  const emergencyPhone =
    carePlanQuery.data?.liveData?.episode.emergencyPhone ??
    carePlanQuery.data?.cachedSnapshot?.emergencyPhone ??
    activeEpisode?.emergencyPhone ??
    '108';
  const facilityLabel =
    carePlanQuery.data?.liveData?.episode.facilityName ??
    carePlanQuery.data?.cachedSnapshot?.facilityName ??
    activeEpisode?.facilityName ??
    'Clinic';

  const episodeTasks = tasksQuery.data?.tasks ?? [];
  const personalItems = routinesQuery.data?.items ?? [];
  const personalLogs = routinesQuery.data?.recentLogs ?? [];
  const totalTasksCount = episodeTasks.length + personalItems.length;
  const completedTasksCount =
    episodeTasks.filter((t) => t.status === 'PATIENT_COMPLETED' || t.status === 'STAFF_VERIFIED')
      .length +
    new Set(
      personalLogs
        .filter((l) => l.status === 'TAKEN' || l.status === 'COMPLETED')
        .map((l) => l.itemId),
    ).size;

  const recoveryPercent =
    totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 75;

  const nextMed = personalItems.find((item) => item.kind === 'MEDICINE');
  const nextVisit =
    carePlanQuery.data?.liveData?.followUps[0]?.appointmentAt ??
    personalItems.find((item) => item.kind === 'APPOINTMENT')?.reminderTimes[0];

  const livePlan = carePlanQuery.data?.liveData;
  const cachedPlan = carePlanQuery.data?.cachedSnapshot;
  const isOfflineCached = carePlanQuery.data?.source === 'OFFLINE_CACHE';

  const woundText =
    livePlan?.instructions.find((i) => i.category === 'WOUND_CARE')?.approvedText ??
    cachedPlan?.instructions?.find((i) => i.category === 'WOUND_CARE')?.approvedText ??
    'Keep any surgical dressing clean and dry until your care team advises removal.';
  const activityText =
    livePlan?.instructions.find((i) => i.category === 'ACTIVITY')?.approvedText ??
    cachedPlan?.instructions?.find((i) => i.category === 'ACTIVITY')?.approvedText ??
    'Follow gentle movement guidelines and rest between short walks.';
  const dietText =
    livePlan?.instructions.find((i) => i.category === 'DIET')?.approvedText ??
    cachedPlan?.instructions?.find((i) => i.category === 'DIET')?.approvedText ??
    'Stay hydrated and follow small, balanced meals as advised at discharge.';

  const currentVersion = livePlan?.currentVersion;
  const isAcknowledged = Boolean(livePlan?.currentAcknowledgement);

  return (
    <View style={styles.screen}>
      <WellnestHeader showProfileAndPrivacy />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <UrgentHelpBanner emergencyPhone={emergencyPhone} facilityLabel={facilityLabel} />

        {isOfflineCached ? (
          <Pressable onPress={() => router.push('/privacy')}>
            <WellnestCard tone="peach" style={styles.offlineBanner}>
              <Text style={styles.offlineTitle}>Offline mode · Showing saved care plan</Text>
              <Text style={styles.offlineMeta}>
                Clinician-confirmed snapshot is stored securely on this device. Tap to inspect ›
              </Text>
            </WellnestCard>
          </Pressable>
        ) : null}

        <PageIntro
          eyebrow={`${formatRecoveryHeaderLabel()}  /  ${getRecoveryDayLabel(activeEpisode?.startedAt)}`}
          title={`Good morning, ${firstName}`}
        />

        {combinedEpisodes.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
            {combinedEpisodes.map((ep) => {
              const selected = activeEpisode?.episodeId === ep.episodeId;
              return (
                <Pressable
                  key={ep.episodeId}
                  onPress={() => setSelectedEpisodeId(ep.episodeId)}
                  style={[styles.episodeChip, selected && styles.episodeChipActive]}
                >
                  <Text style={[styles.episodeChipText, selected && styles.episodeChipTextActive]}>
                    {`${ep.facilityName}${ep.accessRole === 'CAREGIVER' ? ' (Caregiver)' : ''}`}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open recovery timeline"
          onPress={() => router.push('/timeline')}
          style={({ pressed }) => [styles.navyHeroCard, pressed && styles.pressed]}
        >
          <View style={styles.heroLeft}>
            <Text style={styles.heroEyebrow}>RECOVERY SCORE</Text>
            <Text style={styles.heroTitle}>
              {recoveryPercent >= 75 ? 'Steady progress' : 'Taking it step by step'}
            </Text>
            <Text style={styles.heroSub}>Based on your daily tasks & routines</Text>
          </View>
          <ProgressRing percent={recoveryPercent} />
        </Pressable>

        <View style={styles.shortcutRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(patient)/tasks')}
            style={({ pressed }) => [styles.shortcutCard, pressed && styles.pressed]}
          >
            <View style={styles.iconCircleMint}>
              <Heart size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </View>
            <Text style={styles.shortcutTitle}>Daily tasks</Text>
            <Text style={styles.shortcutSub}>
              {totalTasksCount > 0 ? `${completedTasksCount} of ${totalTasksCount} done` : 'No tasks yet'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(patient)/medications')}
            style={({ pressed }) => [styles.shortcutCard, pressed && styles.pressed]}
          >
            <View style={styles.iconCircleMint}>
              <Calendar size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </View>
            <Text style={styles.shortcutTitle}>Medicines</Text>
            <Text style={styles.shortcutSub}>
              {nextMed?.reminderTimes[0] ? `${nextMed.reminderTimes[0]} schedule` : 'View routine'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/appointments')}
            style={({ pressed }) => [styles.shortcutCard, pressed && styles.pressed]}
          >
            <View style={styles.iconCircleMint}>
              <Users size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </View>
            <Text style={styles.shortcutTitle}>Visits</Text>
            <Text style={styles.shortcutSub}>
              {nextVisit
                ? new Date(nextVisit).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                : 'Schedule follow-up'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.toolsRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/tracker')}
            style={({ pressed }) => [styles.toolCardMint, pressed && styles.pressed]}
          >
            <View style={styles.iconCircleWhite}>
              <Heart size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </View>
            <Text style={styles.toolTitle}>Health tracker</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/journal')}
            style={({ pressed }) => [styles.toolCardWhite, pressed && styles.pressed]}
          >
            <View style={styles.iconCircleMint}>
              <Bookmark size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </View>
            <Text style={styles.toolTitle}>Journal</Text>
          </Pressable>
        </View>

        <ActionListRow
          icon={<Calendar size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title="Upcoming surgery"
          subtitle="Preparation checklist & clinic instructions"
          onPress={() => router.push('/surgery')}
        />

        {activeEpisode ? (
          <>
            <WellnestCard tone="white">
              <View style={styles.doctorRow}>
                <Image
                  source={careMedia.doctorPortrait}
                  style={styles.avatar}
                  accessibilityLabel="Lead clinician portrait"
                />
                <View style={styles.doctorCopy}>
                  <Text style={styles.planTitle}>Your discharge care plan</Text>
                  <Text style={styles.planMeta}>
                    {`${currentVersion?.authorName ?? cachedPlan?.authorName ?? 'Care Team'} · ${facilityLabel}`}
                  </Text>
                </View>
              </View>

              <VerificationBadge
                state={
                  (currentVersion?.verificationState ??
                    cachedPlan?.verificationState ??
                    'CLINICIAN_CONFIRMED') as 'CLINICIAN_CONFIRMED'
                }
              />

              <Text style={styles.planTimestamp}>
                {`Last updated ${
                  currentVersion?.publishedAt
                    ? new Date(currentVersion.publishedAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'on latest clinic confirmation'
                }`}
              </Text>

              <Pressable
                accessibilityRole="button"
                onPress={() => setDiffModalOpen(true)}
                style={({ pressed }) => [styles.diffBanner, pressed && styles.pressed]}
              >
                <Text style={styles.diffBannerText}>
                  {`What Changed in v${currentVersion?.versionNumber ?? cachedPlan?.versionNumber ?? 1}  →`}
                </Text>
              </Pressable>
            </WellnestCard>

            <WellnestCard tone="white">
              <View style={styles.instructionBlock}>
                <Text style={styles.instructionHeading}>Wound</Text>
                <Text style={styles.instructionBody}>{woundText}</Text>
              </View>
              <View style={styles.instructionDivider} />
              <View style={styles.instructionBlock}>
                <Text style={styles.instructionHeading}>Activity</Text>
                <Text style={styles.instructionBody}>{activityText}</Text>
              </View>
              <View style={styles.instructionDivider} />
              <View style={styles.instructionBlock}>
                <Text style={styles.instructionHeading}>Diet</Text>
                <Text style={styles.instructionBody}>{dietText}</Text>
              </View>
            </WellnestCard>

            {activeEpisode.accessRole === 'PATIENT' ? (
              <View style={styles.actionStack}>
                <WellnestButton
                  label={
                    isAcknowledged
                      ? 'Receipt Acknowledged ✓'
                      : acknowledgeMutation.isPending
                        ? 'Recording acknowledgement...'
                        : 'Acknowledge Receipt'
                  }
                  disabled={isAcknowledged || acknowledgeMutation.isPending || isOfflineCached}
                  onPress={() => acknowledgeMutation.mutate()}
                />
                <WellnestButton
                  label="Ask Question"
                  variant="outlined"
                  onPress={() => router.push('/(patient)/tasks')}
                />
                <WellnestButton
                  label={pdfMutation.isPending ? 'Preparing PDF...' : 'Download PDF Summary'}
                  variant="outlined"
                  disabled={pdfMutation.isPending || isOfflineCached}
                  onPress={() => {
                    setPdfFeedback(null);
                    pdfMutation.mutate();
                  }}
                />
                {ackFeedback ? <Text style={styles.feedbackText}>{ackFeedback}</Text> : null}
                {pdfFeedback ? <Text style={styles.feedbackText}>{pdfFeedback}</Text> : null}
              </View>
            ) : (
              <View style={styles.actionStack}>
                <WellnestCard tone="mint">
                  <Text style={styles.caregiverNoteTitle}>Viewing as Named Caregiver</Text>
                  <Text style={styles.caregiverNoteBody}>
                    {`Scoped permissions enforced for ${facilityLabel}. Use Tasks or Meds tabs to support your family member.`}
                  </Text>
                </WellnestCard>
                <WellnestButton
                  label={pdfMutation.isPending ? 'Preparing PDF...' : 'Download PDF Summary'}
                  variant="outlined"
                  disabled={pdfMutation.isPending || isOfflineCached}
                  onPress={() => {
                    setPdfFeedback(null);
                    pdfMutation.mutate();
                  }}
                />
                {pdfFeedback ? <Text style={styles.feedbackText}>{pdfFeedback}</Text> : null}
              </View>
            )}
          </>
        ) : (
          <WellnestCard tone="mint">
            <Text style={styles.caregiverNoteTitle}>Personal Routine Mode Active</Text>
            <Text style={styles.caregiverNoteBody}>
              Track your medicines, daily checklist, and vitals right away. When you receive a
              hospital discharge QR or code, tap below to link it anytime.
            </Text>
            <WellnestButton
              label="Link Hospital Invite Code"
              onPress={() => router.push('/(auth)/invite')}
            />
          </WellnestCard>
        )}
      </ScrollView>

      <WellnestDialog
        visible={diffModalOpen}
        title={`Plan Version v${currentVersion?.versionNumber ?? cachedPlan?.versionNumber ?? 1} Details`}
        subtitle={
          currentVersion?.changeSummary ||
          versionDiffQuery.data?.diff?.summaryText ||
          'Initial clinician-confirmed home recovery snapshot.'
        }
        primaryLabel="Done"
        onPrimaryPress={() => setDiffModalOpen(false)}
        onRequestClose={() => setDiffModalOpen(false)}
      >
        <View style={styles.diffModalCard}>
          <Text style={styles.diffModalLabel}>Reason for visit / pathway</Text>
          <Text style={styles.diffModalValue}>
            {currentVersion?.reasonForVisitApproved ??
              cachedPlan?.reasonForVisitApproved ??
              activeEpisode?.pathway}
          </Text>
          {versionDiffQuery.data?.hasDiff && versionDiffQuery.data.diff ? (
            <Text style={styles.diffModalMeta}>
              {`Added instructions: ${versionDiffQuery.data.diff.instructionsAdded ?? 0} · Removed: ${versionDiffQuery.data.diff.instructionsRemoved ?? 0}`}
            </Text>
          ) : null}
        </View>
      </WellnestDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: mobileTheme.colors.canvas,
  },
  scrollContent: {
    paddingHorizontal: mobileTheme.spacing.screenHorizontal,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 11,
  },
  offlineBanner: {
    gap: 2,
    paddingVertical: 10,
  },
  offlineTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.amberText,
  },
  offlineMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
  },
  chipScroll: {
    gap: 8,
  },
  episodeChip: {
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: mobileTheme.colors.borderStrong,
    backgroundColor: mobileTheme.colors.surfaceCard,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  episodeChipActive: {
    backgroundColor: mobileTheme.colors.navy,
    borderColor: mobileTheme.colors.navy,
  },
  episodeChipText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.navy,
  },
  episodeChipTextActive: {
    color: mobileTheme.colors.textInverse,
  },
  navyHeroCard: {
    backgroundColor: mobileTheme.colors.navy,
    borderRadius: mobileTheme.radii.lg,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    elevation: 2,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  heroLeft: {
    flex: 1,
    gap: 4,
  },
  heroEyebrow: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: mobileTheme.colors.mint,
  },
  heroTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 21,
    lineHeight: 27,
    color: mobileTheme.colors.textInverse,
  },
  heroSub: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.mint,
  },
  shortcutRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shortcutCard: {
    flex: 1,
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    borderRadius: mobileTheme.radii.lg,
    paddingHorizontal: 10,
    paddingVertical: 12,
    gap: 5,
  },
  iconCircleMint: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: mobileTheme.colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleWhite: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: mobileTheme.colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.navy,
  },
  shortcutSub: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
  },
  toolsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toolCardMint: {
    flex: 1,
    minHeight: 52,
    backgroundColor: mobileTheme.colors.mint,
    borderRadius: mobileTheme.radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolCardWhite: {
    flex: 1,
    minHeight: 52,
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    borderRadius: mobileTheme.radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.navy,
    flexShrink: 1,
  },
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 999,
  },
  doctorCopy: {
    flex: 1,
    gap: 2,
  },
  planTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 17,
    color: mobileTheme.colors.navy,
  },
  planMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  planTimestamp: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
  },
  diffBanner: {
    backgroundColor: mobileTheme.colors.mint,
    borderRadius: 10,
    minHeight: 38,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  diffBannerText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.teal,
  },
  instructionBlock: {
    gap: 3,
  },
  instructionDivider: {
    height: 1,
    backgroundColor: mobileTheme.colors.border,
  },
  instructionHeading: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.navy,
  },
  instructionBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.textBody,
  },
  actionStack: {
    gap: 10,
    marginTop: 2,
  },
  feedbackText: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  caregiverNoteTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 16,
    color: mobileTheme.colors.navy,
  },
  caregiverNoteBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.textBody,
  },
  diffModalCard: {
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    padding: 12,
    gap: 6,
  },
  diffModalLabel: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 12,
    color: mobileTheme.colors.teal,
  },
  diffModalValue: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.navy,
  },
  diffModalMeta: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  pressed: {
    opacity: 0.78,
  },
});
