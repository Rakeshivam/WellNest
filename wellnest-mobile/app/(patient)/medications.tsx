import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import {
  DateChipRow,
  PageIntro,
  WellnestButton,
  WellnestCard,
  WellnestInput,
} from '@/components/ui/Controls';
import { ListenButton } from '@/components/ui/ListenButton';
import { TimeSlotPill } from '@/components/ui/TimeSlotPill';
import { VerificationBadge, type VerificationBadgeState } from '@/components/ui/VerificationBadge';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { mobileApi } from '@/lib/api';
import { buildDateWindow } from '@/lib/dateUtils';
import { getLocaleTag, getMealTimingLabel, useMobileI18n } from '@/lib/i18n';
import { makeIdempotencyKey } from '@/lib/idempotency';
import {
  ForbiddenScopeError,
  useEpisodeMedicationsQuery,
  useMyEpisodesQuery,
  usePersonalRoutinesQuery,
  useSharedEpisodesQuery,
} from '@/lib/queries';
import { careMedia, mobileTheme } from '@/theme/tokens';

function mapVerificationState(state: string): VerificationBadgeState {
  if (state === 'VERIFIED' || state === 'CLINICIAN_CONFIRMED') return 'CLINICIAN_CONFIRMED';
  if (state === 'DISCREPANCY_FLAGGED') return 'DISCREPANCY_FLAGGED';
  return 'IMPORTED_UNVERIFIED';
}

const PRESET_DAY_TIMES = [
  { key: 'morning', hhmm: '08:00' },
  { key: 'afternoon', hhmm: '13:00' },
  { key: 'evening', hhmm: '18:00' },
  { key: 'night', hhmm: '21:00' },
] as const;

const MEAL_OPTIONS = ['AFTER_FOOD', 'BEFORE_FOOD', 'ANYTIME'] as const;

/**
 * Medication center combining reconciled hospital discharge statements,
 * visual time-of-day pills, audio read-aloud, caregiver Hide-Meds enforcement,
 * discrepancy issue reporting, dose logging, and self-entered medicine reminders.
 */
export default function MedicationCenterScreen() {
  const queryClient = useQueryClient();
  const { actor, selectedEpisodeId, privacyPrefs, updatePrivacyPrefs } = useMobileAuth();
  const { lang, copy } = useMobileI18n();
  const localeTag = getLocaleTag(lang);

  const dateOptions = useMemo(() => buildDateWindow(-1, 3, new Date(), localeTag), [localeTag]);
  const [selectedDay, setSelectedDay] = useState(dateOptions[1]!.key);

  const [issueTarget, setIssueTarget] = useState<{ id: string; name: string } | null>(null);
  const [issueNote, setIssueNote] = useState('');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [medTitle, setMedTitle] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medTime, setMedTime] = useState('08:00');
  const [medMealTiming, setMedMealTiming] = useState<'AFTER_FOOD' | 'BEFORE_FOOD' | 'ANYTIME'>('AFTER_FOOD');
  const [hideDetailsOnLockScreen, setHideDetailsOnLockScreen] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const myEpisodesQuery = useMyEpisodesQuery(Boolean(actor));
  const sharedEpisodesQuery = useSharedEpisodesQuery(Boolean(actor));
  const routinesQuery = usePersonalRoutinesQuery(Boolean(actor));

  const episodeId =
    selectedEpisodeId ??
    myEpisodesQuery.data?.[0]?.episodeId ??
    sharedEpisodesQuery.data?.[0]?.episodeId ??
    null;

  const episodeMedsQuery = useEpisodeMedicationsQuery(episodeId);

  const personalMeds = (routinesQuery.data?.items ?? []).filter((item) => item.kind === 'MEDICINE');
  const recentLogs = routinesQuery.data?.recentLogs ?? [];
  const totalDosesToday = personalMeds.length;
  const recordedTodayIds = new Set(
    recentLogs
      .filter((log) => log.scheduledFor.startsWith(selectedDay))
      .map((log) => log.itemId),
  );
  const recordedCount = personalMeds.filter((m) => recordedTodayIds.has(m.id)).length;
  const nextPendingMed = personalMeds.find((m) => !recordedTodayIds.has(m.id)) ?? personalMeds[0];

  const logDoseMutation = useMutation({
    mutationFn: async (status: 'TAKEN' | 'SKIPPED') => {
      if (!nextPendingMed) {
        throw new Error(copy.meds.addFirstHint);
      }
      const { error } = await mobileApi.POST('/v1/personal/routines/{id}/logs', {
        params: { path: { id: nextPendingMed.id } },
        body: {
          status,
          scheduledForIso: `${selectedDay}T09:00:00.000Z`,
        },
      });
      if (error) throw new Error(copy.meds.feedbackMissed);
    },
    onSuccess: async (_, status) => {
      setFeedback(status === 'TAKEN' ? copy.meds.feedbackTaken : copy.meds.feedbackMissed);
      await queryClient.invalidateQueries({ queryKey: ['mobile-personal-routines'] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const addPersonalMedMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await mobileApi.POST('/v1/personal/routines', {
        body: {
          kind: 'MEDICINE',
          title: medTitle.trim(),
          doseOrDetail: medDose.trim() || undefined,
          mealTiming: medMealTiming,
          reminderTimes: [medTime.trim() || '08:00'],
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          timezone: 'Asia/Kolkata',
          hideDetailsOnLockScreen,
          disclaimerAccepted: true,
        },
      });
      if (error || !data) throw new Error(copy.meds.medNamePlaceholder);
      return data;
    },
    onSuccess: async () => {
      setMedTitle('');
      setMedDose('');
      setAddModalOpen(false);
      setFeedback(copy.meds.feedbackAdded);
      await queryClient.invalidateQueries({ queryKey: ['mobile-personal-routines'] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const reportIssueMutation = useMutation({
    mutationFn: async () => {
      if (!episodeId || !issueTarget) throw new Error('No episode selected.');
      const { error } = await mobileApi.POST('/v1/episodes/{id}/medications/{medId}/report-issue', {
        params: { path: { id: episodeId, medId: issueTarget.id } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
        body: { note: issueNote.trim() },
      });
      if (error) throw new Error(copy.meds.reportPlaceholder);
    },
    onSuccess: async () => {
      setIssueTarget(null);
      setIssueNote('');
      setFeedback(copy.meds.feedbackConcernSent);
      await queryClient.invalidateQueries({ queryKey: ['mobile-episode-tasks', episodeId] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const isExcludedForCaregiver = episodeMedsQuery.error instanceof ForbiddenScopeError;
  const rawStatements = episodeMedsQuery.data?.statements ?? [];
  const discrepancies = (episodeMedsQuery.data?.discrepancies ?? []).filter(
    (d) => d.resolutionState === 'OPEN',
  );
  const reconciledStatements = rawStatements.filter((m) => m.listBucket === 'RECONCILED');
  const statements =
    reconciledStatements.length > 0 && discrepancies.length === 0
      ? reconciledStatements
      : rawStatements;

  return (
    <View style={styles.screen}>
      <WellnestHeader />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow={episodeId ? copy.meds.eyebrowClinic : copy.meds.eyebrowPersonal}
          title={copy.meds.title}
          subtitle={copy.meds.subtitle}
        />

        <DateChipRow options={dateOptions} selectedKey={selectedDay} onSelect={setSelectedDay} />

        <WellnestCard tone="peach" style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>{copy.meds.safetyTitle}</Text>
          <Text style={styles.noticeBody}>{copy.meds.safetyBody}</Text>
          <ListenButton textToRead={`${copy.meds.safetyTitle}. ${copy.meds.safetyBody}`} compact />
        </WellnestCard>

        <View style={styles.navyDoseCard}>
          <Text style={styles.doseEyebrow}>{`${selectedDay}  ·  ${copy.meds.doseLogSuffix}`}</Text>
          <Text style={styles.doseTitle}>
            {totalDosesToday > 0
              ? `${recordedCount} / ${totalDosesToday} ${copy.meds.dosesRecordedSuffix}`
              : copy.meds.noScheduleYet}
          </Text>
          <Text style={styles.doseSub}>
            {nextPendingMed
              ? `${nextPendingMed.title}${nextPendingMed.doseOrDetail ? ` · ${nextPendingMed.doseOrDetail}` : ''}`
              : copy.meds.addFirstHint}
          </Text>
          <View style={styles.doseActionRow}>
            <View style={styles.flexOne}>
              <WellnestButton
                label={copy.home.markTaken}
                variant="mint"
                disabled={!nextPendingMed || logDoseMutation.isPending}
                onPress={() => logDoseMutation.mutate('TAKEN')}
              />
            </View>
            <View style={styles.flexOne}>
              <WellnestButton
                label={copy.home.markMissed}
                variant="peach"
                disabled={!nextPendingMed || logDoseMutation.isPending}
                onPress={() => logDoseMutation.mutate('SKIPPED')}
              />
            </View>
          </View>
        </View>

        <WellnestCard tone="white" style={styles.reminderCard}>
          <View style={styles.switchHeader}>
            <View style={styles.flexOne}>
              <Text style={styles.cardTitle}>{copy.meds.lockScreenPrivacyTitle}</Text>
              <Text style={styles.cardMeta}>
                {privacyPrefs.privateNotifications
                  ? copy.meds.lockScreenPrivacyOn
                  : copy.meds.lockScreenPrivacyOff}
              </Text>
            </View>
            <Switch
              value={privacyPrefs.privateNotifications}
              onValueChange={(next) => void updatePrivacyPrefs({ privateNotifications: next })}
              trackColor={{
                false: mobileTheme.colors.switchOffTrack,
                true: mobileTheme.colors.teal,
              }}
              thumbColor={mobileTheme.colors.surfaceCard}
            />
          </View>
        </WellnestCard>

        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

        {episodeId ? (
          isExcludedForCaregiver ? (
            <WellnestCard tone="white">
              <View style={styles.excludedHeader}>
                <Lock size={18} color={mobileTheme.colors.teal} />
                <Text style={styles.cardTitle}>{copy.meds.hiddenByPatientTitle}</Text>
              </View>
              <Text style={styles.cardMeta}>{copy.meds.hiddenByPatientBody}</Text>
            </WellnestCard>
          ) : statements.length > 0 ? (
            <View style={styles.sectionStack}>
              <Text style={styles.sectionHeading}>{copy.meds.hospitalMedsHeading}</Text>

              {discrepancies.length > 0 ? (
                <WellnestCard tone="peach">
                  <Text style={styles.discrepancyTitle}>
                    {`${discrepancies.length} ${copy.meds.discrepancyBannerPrefix}`}
                  </Text>
                  <Text style={styles.noticeBody}>{copy.meds.discrepancyBannerBody}</Text>
                </WellnestCard>
              ) : null}

              {statements.map((med) => {
                const doseLine = [med.structuredFields.strength, med.structuredFields.dose]
                  .filter(Boolean)
                  .join(' · ');
                const timingLine =
                  [med.structuredFields.frequency, med.structuredFields.duration]
                    .filter(Boolean)
                    .join(' · ') || med.rawSourceText;
                const readAloud = `${med.structuredFields.name}. ${doseLine}. ${timingLine}`;

                return (
                  <WellnestCard key={med.id} tone="white">
                    <Text style={styles.medName}>{med.structuredFields.name}</Text>
                    {doseLine ? <Text style={styles.medDose}>{doseLine}</Text> : null}
                    <Text style={styles.medMeta}>{timingLine}</Text>
                    <View style={styles.badgeActionRow}>
                      <VerificationBadge
                        state={mapVerificationState(med.verificationState)}
                        verifierRole={med.verifierRole}
                      />
                      <ListenButton textToRead={readAloud} compact />
                    </View>
                    <WellnestButton
                      label={copy.meds.reportWrongBtn}
                      variant="outlined"
                      onPress={() =>
                        setIssueTarget({ id: med.id, name: med.structuredFields.name })
                      }
                    />
                  </WellnestCard>
                );
              })}
            </View>
          ) : null
        ) : null}

        <WellnestCard tone="white">
          <View style={styles.personalHeader}>
            <View style={styles.flexOne}>
              <Text style={styles.cardTitle}>{copy.meds.personalSectionTitle}</Text>
              <Text style={styles.cardMeta}>{copy.meds.personalSectionSub}</Text>
            </View>
            <VerificationBadge state="SELF_ENTERED" />
          </View>

          {personalMeds.length === 0 ? (
            <Text style={styles.cardMeta}>{copy.meds.emptyPersonalHint}</Text>
          ) : (
            personalMeds.map((item) => (
              <View key={item.id} style={styles.personalMedRow}>
                <View style={styles.nextMedTop}>
                  <Text style={styles.medTitleSmall}>{item.title}</Text>
                  <ListenButton
                    textToRead={`${item.title}. ${item.doseOrDetail ?? ''}. ${item.reminderTimes[0] ?? '08:00'}`}
                    compact
                  />
                </View>
                {item.doseOrDetail ? <Text style={styles.cardMeta}>{item.doseOrDetail}</Text> : null}
                <TimeSlotPill
                  hhmm={item.reminderTimes[0] ?? '08:00'}
                  mealTiming={item.mealTiming}
                  lang={lang}
                />
              </View>
            ))
          )}

          <WellnestButton
            label={copy.meds.addPersonalBtn}
            variant="outlined"
            onPress={() => setAddModalOpen(true)}
          />
        </WellnestCard>

        <Image
          source={careMedia.medicineEditorial}
          style={styles.editorialArtwork}
          resizeMode="cover"
          accessibilityLabel={copy.meds.title}
        />
      </ScrollView>

      <WellnestDialog
        visible={Boolean(issueTarget)}
        title={`${copy.meds.reportModalPrefix} ${issueTarget?.name ?? ''}`}
        subtitle={copy.meds.reportModalSub}
        primaryLabel={reportIssueMutation.isPending ? copy.common.sending : copy.meds.reportModalSubmit}
        primaryDisabled={issueNote.trim().length < 5 || reportIssueMutation.isPending}
        onPrimaryPress={() => reportIssueMutation.mutate()}
        secondaryLabel={copy.common.cancel}
        onSecondaryPress={() => setIssueTarget(null)}
        onRequestClose={() => setIssueTarget(null)}
      >
        <WellnestInput
          value={issueNote}
          onChangeText={setIssueNote}
          multiline
          placeholder={copy.meds.reportPlaceholder}
          accessibilityLabel={copy.meds.reportModalPrefix}
        />
      </WellnestDialog>

      <WellnestDialog
        visible={addModalOpen}
        title={copy.meds.addModalTitle}
        subtitle={copy.meds.addModalSub}
        primaryLabel={addPersonalMedMutation.isPending ? copy.common.saving : copy.meds.addModalSubmit}
        primaryDisabled={medTitle.trim().length < 2 || addPersonalMedMutation.isPending}
        onPrimaryPress={() => addPersonalMedMutation.mutate()}
        secondaryLabel={copy.common.cancel}
        onSecondaryPress={() => setAddModalOpen(false)}
        onRequestClose={() => setAddModalOpen(false)}
      >
        <WellnestInput
          value={medTitle}
          onChangeText={setMedTitle}
          placeholder={copy.meds.medNamePlaceholder}
          accessibilityLabel={copy.meds.medNamePlaceholder}
        />
        <WellnestInput
          value={medDose}
          onChangeText={setMedDose}
          placeholder={copy.meds.medDosePlaceholder}
          accessibilityLabel={copy.meds.medDosePlaceholder}
        />
        <Text style={styles.modalFieldLabel}>{copy.meds.medTimeLabel}</Text>
        <View style={styles.presetRow}>
          {PRESET_DAY_TIMES.map((slot) => {
            const active = medTime === slot.hhmm;
            return (
              <Pressable
                key={slot.key}
                accessibilityRole="button"
                onPress={() => setMedTime(slot.hhmm)}
                style={[styles.presetChip, active && styles.presetChipActive]}
              >
                <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>
                  {copy.periods[slot.key]}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.presetRow}>
          {MEAL_OPTIONS.map((mealKey) => {
            const active = medMealTiming === mealKey;
            return (
              <Pressable
                key={mealKey}
                accessibilityRole="button"
                onPress={() => setMedMealTiming(mealKey)}
                style={[styles.presetChip, active && styles.presetChipActive]}
              >
                <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>
                  {getMealTimingLabel(mealKey, lang)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.switchHeader}>
          <Text style={styles.cardMeta}>{copy.meds.hideOnLockScreenLabel}</Text>
          <Switch
            value={hideDetailsOnLockScreen}
            onValueChange={setHideDetailsOnLockScreen}
            trackColor={{
              false: mobileTheme.colors.switchOffTrack,
              true: mobileTheme.colors.teal,
            }}
            thumbColor={mobileTheme.colors.surfaceCard}
          />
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
    gap: 10,
  },
  noticeCard: {
    gap: 6,
    paddingVertical: 11,
  },
  noticeTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.amberText,
  },
  noticeBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: mobileTheme.colors.textMuted,
  },
  navyDoseCard: {
    backgroundColor: mobileTheme.colors.navy,
    borderRadius: mobileTheme.radii.lg,
    padding: 15,
    gap: 6,
  },
  doseEyebrow: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: mobileTheme.colors.mint,
  },
  doseTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 21,
    lineHeight: 27,
    color: mobileTheme.colors.textInverse,
  },
  doseSub: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.mint,
  },
  doseActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  flexOne: {
    flex: 1,
  },
  reminderCard: {
    paddingVertical: 11,
  },
  switchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.navy,
  },
  cardMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  feedbackText: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  excludedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionStack: {
    gap: 10,
  },
  sectionHeading: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 17,
    color: mobileTheme.colors.navy,
  },
  discrepancyTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.crimson,
  },
  medName: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 19,
    color: mobileTheme.colors.navy,
  },
  medDose: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 15,
    color: mobileTheme.colors.textBody,
  },
  medMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    color: mobileTheme.colors.textMuted,
  },
  badgeActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  personalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  personalMedRow: {
    borderTopWidth: 1,
    borderTopColor: mobileTheme.colors.border,
    paddingTop: 10,
    gap: 6,
  },
  nextMedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  medTitleSmall: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 16,
    color: mobileTheme.colors.navy,
    flex: 1,
  },
  modalFieldLabel: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.navy,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: mobileTheme.radii.pill,
    borderWidth: 1,
    borderColor: mobileTheme.colors.borderStrong,
    backgroundColor: mobileTheme.colors.canvas,
  },
  presetChipActive: {
    backgroundColor: mobileTheme.colors.navy,
    borderColor: mobileTheme.colors.navy,
  },
  presetChipText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 12,
    color: mobileTheme.colors.navy,
  },
  presetChipTextActive: {
    color: mobileTheme.colors.textInverse,
  },
  editorialArtwork: {
    width: '100%',
    height: 106,
    borderRadius: mobileTheme.radii.lg,
    marginTop: 2,
  },
});
