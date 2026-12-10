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
import { ListenButton } from '@/components/ui/ListenButton';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { TimeSlotPill } from '@/components/ui/TimeSlotPill';
import { UrgentHelpBanner } from '@/components/ui/UrgentHelpBanner';
import { VerificationBadge } from '@/components/ui/VerificationBadge';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { mobileApi } from '@/lib/api';
import { formatRecoveryHeaderLabel, getRecoveryDayLabel } from '@/lib/dateUtils';
import { getDayPartInfo, getLocaleTag, useMobileI18n } from '@/lib/i18n';
import { makeIdempotencyKey } from '@/lib/idempotency';
import {
  ForbiddenScopeError,
  useEpisodeCarePlanQuery,
  useEpisodeMedicationsQuery,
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
 * Primary recovery overview combining personal daily medicine quick-logging with
 * clinician-confirmed discharge instructions, audio read-aloud, and urgent care pathways.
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
  const { lang, copy } = useMobileI18n();
  const localeTag = getLocaleTag(lang);

  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const [ackFeedback, setAckFeedback] = useState<string | null>(null);
  const [doseFeedback, setDoseFeedback] = useState<string | null>(null);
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
  const medsQuery = useEpisodeMedicationsQuery(activeEpisode?.episodeId ?? null);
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

  const todayKey = new Date().toISOString().slice(0, 10);
  const personalItems = routinesQuery.data?.items ?? [];
  const personalMeds = personalItems.filter((item) => item.kind === 'MEDICINE');
  const personalLogs = routinesQuery.data?.recentLogs ?? [];
  const recordedTodayMedIds = new Set(
    personalLogs
      .filter((log) => log.scheduledFor.startsWith(todayKey))
      .map((log) => log.itemId),
  );
  const nextPendingPersonalMed =
    personalMeds.find((m) => !recordedTodayMedIds.has(m.id)) ?? personalMeds[0] ?? null;

  const quickDoseMutation = useMutation({
    mutationFn: async (status: 'TAKEN' | 'SKIPPED') => {
      if (!nextPendingPersonalMed) throw new Error(copy.home.nextDoseEmptyTitle);
      const { error } = await mobileApi.POST('/v1/personal/routines/{id}/logs', {
        params: { path: { id: nextPendingPersonalMed.id } },
        body: {
          status,
          scheduledForIso: `${todayKey}T09:00:00.000Z`,
        },
      });
      if (error) throw new Error(copy.meds.feedbackMissed);
    },
    onSuccess: async (_, status) => {
      setDoseFeedback(status === 'TAKEN' ? copy.meds.feedbackTaken : copy.meds.feedbackMissed);
      await queryClient.invalidateQueries({ queryKey: ['mobile-personal-routines'] });
    },
    onError: (err: Error) => setDoseFeedback(err.message),
  });

  const acknowledgeMutation = useMutation({
    mutationFn: async () => {
      const planVersionId = carePlanQuery.data?.liveData?.currentVersion?.id;
      if (!activeEpisode || !planVersionId) {
        throw new Error(copy.home.awaitingClinicPlan);
      }
      const { data, error } = await mobileApi.POST('/v1/episodes/{id}/acknowledgements', {
        params: { path: { id: activeEpisode.episodeId } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
        body: {
          planVersionId,
          status: 'UNDERSTOOD',
        },
      });
      if (error || !data) throw new Error(copy.home.acknowledging);
      return data;
    },
    onSuccess: async () => {
      setAckFeedback(copy.home.ackSavedFeedback);
      await queryClient.invalidateQueries({
        queryKey: ['mobile-episode-care-plan', activeEpisode?.episodeId],
      });
    },
    onError: (err: Error) => setAckFeedback(err.message),
  });

  const pdfMutation = useMutation({
    mutationFn: async () => {
      if (!activeEpisode) {
        throw new Error(copy.home.noPublishedPlanYet);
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

  const firstName = actor?.fullName.split(' ')[0] ?? '';
  const emergencyPhone =
    carePlanQuery.data?.liveData?.episode.emergencyPhone ??
    carePlanQuery.data?.cachedSnapshot?.emergencyPhone ??
    activeEpisode?.emergencyPhone ??
    '108';
  const facilityLabel =
    carePlanQuery.data?.liveData?.episode.facilityName ??
    carePlanQuery.data?.cachedSnapshot?.facilityName ??
    activeEpisode?.facilityName ??
    copy.common.clinicDefault;

  const episodeTasks = tasksQuery.data?.tasks ?? [];
  const clinicMeds =
    medsQuery.error instanceof ForbiddenScopeError ? [] : (medsQuery.data?.statements ?? []);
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
    totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  const nextVisit =
    carePlanQuery.data?.liveData?.followUps[0]?.appointmentAt ??
    personalItems.find((item) => item.kind === 'APPOINTMENT')?.reminderTimes[0];

  const livePlan = carePlanQuery.data?.liveData;
  const cachedPlan = carePlanQuery.data?.cachedSnapshot;
  const isOfflineCached = carePlanQuery.data?.source === 'OFFLINE_CACHE';

  const woundText =
    livePlan?.instructions.find((i) => i.category === 'WOUND_CARE')?.approvedText ??
    cachedPlan?.instructions?.find((i) => i.category === 'WOUND_CARE')?.approvedText ??
    null;
  const activityText =
    livePlan?.instructions.find((i) => i.category === 'ACTIVITY')?.approvedText ??
    cachedPlan?.instructions?.find((i) => i.category === 'ACTIVITY')?.approvedText ??
    null;
  const dietText =
    livePlan?.instructions.find((i) => i.category === 'DIET')?.approvedText ??
    cachedPlan?.instructions?.find((i) => i.category === 'DIET')?.approvedText ??
    null;

  const currentVersion = livePlan?.currentVersion;
  const isAcknowledged = Boolean(livePlan?.currentAcknowledgement);

  const reconciledClinicMeds = clinicMeds.filter((m) => m.listBucket === 'RECONCILED');
  const activeClinicMeds =
    reconciledClinicMeds.length > 0
      ? reconciledClinicMeds
      : clinicMeds.filter((m) => m.listBucket === 'DISCHARGE');
  const combinedMedsCount =
    personalMeds.length + (activeClinicMeds.length > 0 ? activeClinicMeds.length : clinicMeds.length);
  const firstHospitalMed = activeClinicMeds[0] ?? clinicMeds[0] ?? null;

  const headerSub = activeEpisode
    ? `${formatRecoveryHeaderLabel(new Date(), localeTag)}  /  ${getRecoveryDayLabel(activeEpisode.startedAt, new Date(), copy.common.dayPrefix)}`
    : formatRecoveryHeaderLabel(new Date(), localeTag);

  const spokenSummary = [
    nextPendingPersonalMed
      ? `${nextPendingPersonalMed.title}, ${nextPendingPersonalMed.doseOrDetail ?? ''}`
      : firstHospitalMed
        ? `${firstHospitalMed.structuredFields.name}, ${firstHospitalMed.structuredFields.dose ?? ''}`
        : null,
    woundText,
    activityText,
    dietText,
  ]
    .filter(Boolean)
    .join('. ');

  const nextMedSubLabel = nextPendingPersonalMed?.reminderTimes[0]
    ? `${getDayPartInfo(nextPendingPersonalMed.reminderTimes[0], lang).label} · ${getDayPartInfo(nextPendingPersonalMed.reminderTimes[0], lang).timeText}`
    : combinedMedsCount > 0
      ? `${combinedMedsCount} ${copy.home.medsTitle}`
      : copy.home.scheduleFollowUp;

  return (
    <View style={styles.screen}>
      <WellnestHeader showProfileAndPrivacy />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <UrgentHelpBanner emergencyPhone={emergencyPhone} facilityLabel={facilityLabel} />

        {isOfflineCached ? (
          <Pressable onPress={() => router.push('/privacy')}>
            <WellnestCard tone="peach" style={styles.offlineBanner}>
              <Text style={styles.offlineTitle}>{copy.home.offlineTitle}</Text>
              <Text style={styles.offlineMeta}>{copy.home.offlineSub}</Text>
            </WellnestCard>
          </Pressable>
        ) : null}

        <PageIntro
          eyebrow={headerSub}
          title={firstName ? `${copy.home.greetingPrefix} ${firstName}` : copy.tabs.home}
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
                    {`${ep.facilityName}${ep.accessRole === 'CAREGIVER' ? ` (${copy.home.caregiverTag})` : ''}`}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Primary Next Medicine Card for 1-Tap Daily Action */}
        <WellnestCard tone="white">
          <View style={styles.nextMedTopRow}>
            <Text style={styles.eyebrowTeal}>{copy.home.nextDoseEyebrow}</Text>
            {nextPendingPersonalMed || firstHospitalMed ? (
              <ListenButton
                compact
                textToRead={
                  nextPendingPersonalMed
                    ? `${nextPendingPersonalMed.title}. ${nextPendingPersonalMed.doseOrDetail ?? ''}`
                    : `${firstHospitalMed?.structuredFields.name ?? ''}. ${firstHospitalMed?.structuredFields.frequency ?? ''}`
                }
              />
            ) : null}
          </View>

          {nextPendingPersonalMed ? (
            <>
              <Text style={styles.medHeroName}>{nextPendingPersonalMed.title}</Text>
              {nextPendingPersonalMed.doseOrDetail ? (
                <Text style={styles.medHeroDose}>{nextPendingPersonalMed.doseOrDetail}</Text>
              ) : null}
              <TimeSlotPill
                hhmm={nextPendingPersonalMed.reminderTimes[0] ?? '08:00'}
                mealTiming={nextPendingPersonalMed.mealTiming}
                lang={lang}
              />
              <View style={styles.quickActionRow}>
                <View style={styles.flexOne}>
                  <WellnestButton
                    label={copy.home.markTaken}
                    variant="mint"
                    disabled={quickDoseMutation.isPending}
                    onPress={() => quickDoseMutation.mutate('TAKEN')}
                  />
                </View>
                <View style={styles.flexOne}>
                  <WellnestButton
                    label={copy.home.markMissed}
                    variant="peach"
                    disabled={quickDoseMutation.isPending}
                    onPress={() => quickDoseMutation.mutate('SKIPPED')}
                  />
                </View>
              </View>
            </>
          ) : firstHospitalMed ? (
            <>
              <Text style={styles.medHeroName}>{firstHospitalMed.structuredFields.name}</Text>
              <Text style={styles.medHeroDose}>
                {[firstHospitalMed.structuredFields.strength, firstHospitalMed.structuredFields.dose]
                  .filter(Boolean)
                  .join(' · ') || firstHospitalMed.rawSourceText}
              </Text>
              {firstHospitalMed.structuredFields.frequency ? (
                <Text style={styles.planMeta}>{firstHospitalMed.structuredFields.frequency}</Text>
              ) : null}
              <WellnestButton
                label={copy.home.viewAllMeds}
                variant="outlined"
                onPress={() => router.push('/(patient)/medications')}
              />
            </>
          ) : (
            <>
              <Text style={styles.medHeroName}>{copy.home.nextDoseEmptyTitle}</Text>
              <Text style={styles.planMeta}>{copy.home.nextDoseEmptySub}</Text>
              <WellnestButton
                label={copy.meds.addPersonalBtn}
                variant="outlined"
                onPress={() => router.push('/(patient)/medications')}
              />
            </>
          )}
          {doseFeedback ? <Text style={styles.feedbackText}>{doseFeedback}</Text> : null}
        </WellnestCard>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.home.progressEyebrow}
          onPress={() => router.push('/timeline')}
          style={({ pressed }) => [styles.navyHeroCard, pressed && styles.pressed]}
        >
          <View style={styles.heroLeft}>
            <Text style={styles.heroEyebrow}>{copy.home.progressEyebrow}</Text>
            <Text style={styles.heroTitle}>
              {totalTasksCount === 0
                ? copy.home.progressNoTasks
                : recoveryPercent >= 75
                  ? copy.home.progressSteady
                  : copy.home.progressStarted}
            </Text>
            <Text style={styles.heroSub}>
              {totalTasksCount > 0
                ? `${copy.home.progressSummaryPrefix}: ${completedTasksCount} / ${totalTasksCount}`
                : copy.home.noTasksYet}
            </Text>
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
            <Text style={styles.shortcutTitle}>{copy.home.dailyTasksTitle}</Text>
            <Text style={styles.shortcutSub}>
              {totalTasksCount > 0
                ? `${completedTasksCount} / ${totalTasksCount}`
                : copy.home.noTasksYet}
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
            <Text style={styles.shortcutTitle}>{copy.home.medsTitle}</Text>
            <Text style={styles.shortcutSub}>{nextMedSubLabel}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/appointments')}
            style={({ pressed }) => [styles.shortcutCard, pressed && styles.pressed]}
          >
            <View style={styles.iconCircleMint}>
              <Users size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </View>
            <Text style={styles.shortcutTitle}>{copy.home.visitsTitle}</Text>
            <Text style={styles.shortcutSub}>
              {nextVisit && nextVisit.includes('-')
                ? new Date(nextVisit).toLocaleDateString(localeTag, {
                    day: 'numeric',
                    month: 'short',
                  })
                : copy.home.scheduleFollowUp}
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
            <Text style={styles.toolTitle}>{copy.home.healthTrackerTitle}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/journal')}
            style={({ pressed }) => [styles.toolCardWhite, pressed && styles.pressed]}
          >
            <View style={styles.iconCircleMint}>
              <Bookmark size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </View>
            <Text style={styles.toolTitle}>{copy.home.journalTitle}</Text>
          </Pressable>
        </View>

        {activeEpisode ? (
          <>
            <ActionListRow
              icon={<Calendar size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
              title={copy.home.upcomingSurgeryTitle}
              subtitle={copy.home.upcomingSurgerySub}
              onPress={() => router.push('/surgery')}
            />

            <WellnestCard tone="white">
              <View style={styles.doctorRow}>
                <Image
                  source={careMedia.doctorPortrait}
                  style={styles.avatar}
                  accessibilityLabel={facilityLabel}
                />
                <View style={styles.doctorCopy}>
                  <Text style={styles.planTitle}>{copy.home.dischargePlanTitle}</Text>
                  <Text style={styles.planMeta}>
                    {`${currentVersion?.authorName ?? cachedPlan?.authorName ?? facilityLabel}`}
                  </Text>
                </View>
              </View>

              <View style={styles.badgeListenRow}>
                <VerificationBadge
                  state={
                    (currentVersion?.verificationState ??
                      cachedPlan?.verificationState ??
                      'CLINICIAN_CONFIRMED') as 'CLINICIAN_CONFIRMED'
                  }
                />
                {spokenSummary ? <ListenButton textToRead={spokenSummary} compact /> : null}
              </View>

              <Text style={styles.planTimestamp}>
                {`${copy.home.lastUpdatedPrefix}: ${
                  currentVersion?.publishedAt
                    ? new Date(currentVersion.publishedAt).toLocaleString(localeTag, {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : copy.home.onLatestConfirmation
                }`}
              </Text>

              <Pressable
                accessibilityRole="button"
                onPress={() => setDiffModalOpen(true)}
                style={({ pressed }) => [styles.diffBanner, pressed && styles.pressed]}
              >
                <Text style={styles.diffBannerText}>
                  {`${copy.home.whatChangedPrefix} ${currentVersion?.versionNumber ?? cachedPlan?.versionNumber ?? 1}  →`}
                </Text>
              </Pressable>
            </WellnestCard>

            <WellnestCard tone="white">
              <View style={styles.instructionBlock}>
                <Text style={styles.instructionHeading}>{copy.home.woundHeading}</Text>
                <Text style={styles.instructionBody}>{woundText ?? copy.home.noWoundYet}</Text>
              </View>
              <View style={styles.instructionDivider} />
              <View style={styles.instructionBlock}>
                <Text style={styles.instructionHeading}>{copy.home.activityHeading}</Text>
                <Text style={styles.instructionBody}>
                  {activityText ?? copy.home.noActivityYet}
                </Text>
              </View>
              <View style={styles.instructionDivider} />
              <View style={styles.instructionBlock}>
                <Text style={styles.instructionHeading}>{copy.home.dietHeading}</Text>
                <Text style={styles.instructionBody}>{dietText ?? copy.home.noDietYet}</Text>
              </View>
            </WellnestCard>

            {activeEpisode.accessRole === 'PATIENT' ? (
              <View style={styles.actionStack}>
                <WellnestButton
                  label={
                    isAcknowledged
                      ? copy.home.receiptAcked
                      : acknowledgeMutation.isPending
                        ? copy.home.acknowledging
                        : copy.home.ackReceipt
                  }
                  disabled={isAcknowledged || acknowledgeMutation.isPending || isOfflineCached}
                  onPress={() => acknowledgeMutation.mutate()}
                />
                <WellnestButton
                  label={copy.home.askQuestion}
                  variant="outlined"
                  onPress={() => router.push('/(patient)/tasks')}
                />
                <WellnestButton
                  label={pdfMutation.isPending ? copy.home.preparingPdf : copy.home.downloadPdf}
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
                  <Text style={styles.caregiverNoteTitle}>{copy.home.caregiverModeTitle}</Text>
                  <Text style={styles.caregiverNoteBody}>
                    {`${copy.home.caregiverModeBodyPrefix} ${facilityLabel}.`}
                  </Text>
                </WellnestCard>
                <WellnestButton
                  label={pdfMutation.isPending ? copy.home.preparingPdf : copy.home.downloadPdf}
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
            <Text style={styles.caregiverNoteTitle}>{copy.home.personalModeTitle}</Text>
            <Text style={styles.caregiverNoteBody}>{copy.home.personalModeBody}</Text>
            <WellnestButton
              label={copy.home.linkHospitalBtn}
              onPress={() => router.push('/(auth)/invite')}
            />
          </WellnestCard>
        )}
      </ScrollView>

      <WellnestDialog
        visible={diffModalOpen}
        title={`${copy.home.dischargePlanTitle} v${currentVersion?.versionNumber ?? cachedPlan?.versionNumber ?? 1}`}
        subtitle={
          currentVersion?.changeSummary ||
          versionDiffQuery.data?.diff?.summaryText ||
          copy.home.onLatestConfirmation
        }
        primaryLabel={copy.common.done}
        onPrimaryPress={() => setDiffModalOpen(false)}
        onRequestClose={() => setDiffModalOpen(false)}
      >
        <View style={styles.diffModalCard}>
          <Text style={styles.diffModalValue}>
            {currentVersion?.reasonForVisitApproved ??
              cachedPlan?.reasonForVisitApproved ??
              activeEpisode?.pathway}
          </Text>
          {versionDiffQuery.data?.hasDiff && versionDiffQuery.data.diff ? (
            <Text style={styles.diffModalMeta}>
              {`+${versionDiffQuery.data.diff.instructionsAdded ?? 0} / -${versionDiffQuery.data.diff.instructionsRemoved ?? 0}`}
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
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: mobileTheme.colors.borderStrong,
    backgroundColor: mobileTheme.colors.surfaceCard,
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
  nextMedTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  eyebrowTeal: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: mobileTheme.colors.teal,
  },
  medHeroName: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 19,
    color: mobileTheme.colors.navy,
  },
  medHeroDose: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 14,
    color: mobileTheme.colors.textBody,
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  flexOne: {
    flex: 1,
  },
  navyHeroCard: {
    backgroundColor: mobileTheme.colors.navy,
    borderRadius: mobileTheme.radii.lg,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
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
    fontSize: 20,
    lineHeight: 26,
    color: mobileTheme.colors.textInverse,
  },
  heroSub: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
    color: mobileTheme.colors.mint,
  },
  shortcutRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shortcutCard: {
    flex: 1,
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderRadius: mobileTheme.radii.lg,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    padding: 12,
    gap: 6,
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
    lineHeight: 16,
    color: mobileTheme.colors.textMuted,
  },
  toolsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toolCardMint: {
    flex: 1,
    backgroundColor: mobileTheme.colors.mint,
    borderRadius: mobileTheme.radii.lg,
    borderWidth: 1,
    borderColor: mobileTheme.colors.mintBorder,
    padding: 13,
    gap: 8,
  },
  toolCardWhite: {
    flex: 1,
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderRadius: mobileTheme.radii.lg,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    padding: 13,
    gap: 8,
  },
  toolTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.navy,
  },
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 12,
  },
  doctorCopy: {
    flex: 1,
    gap: 2,
  },
  planTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  planMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  badgeListenRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  planTimestamp: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
  },
  diffBanner: {
    backgroundColor: mobileTheme.colors.mint,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  diffBannerText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.teal,
  },
  instructionBlock: {
    gap: 3,
  },
  instructionHeading: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 16,
    color: mobileTheme.colors.navy,
  },
  instructionBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.textBody,
  },
  instructionDivider: {
    height: 1,
    backgroundColor: mobileTheme.colors.border,
  },
  actionStack: {
    gap: 9,
  },
  feedbackText: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  caregiverNoteTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 17,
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
    gap: 4,
  },
  diffModalValue: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 16,
    color: mobileTheme.colors.navy,
  },
  diffModalMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  pressed: {
    opacity: 0.85,
  },
});
