import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Image,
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
import { VerificationBadge, type VerificationBadgeState } from '@/components/ui/VerificationBadge';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { mobileApi } from '@/lib/api';
import { buildDateWindow } from '@/lib/dateUtils';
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

/**
 * Medication center combining reconciled hospital discharge statements,
 * discrepancy issue reporting, caregiver Hide-Meds enforcement, dose logging,
 * and self-entered medicine reminders.
 */
export default function MedicationCenterScreen() {
  const queryClient = useQueryClient();
  const { actor, selectedEpisodeId, privacyPrefs, updatePrivacyPrefs } = useMobileAuth();

  const dateOptions = useMemo(() => buildDateWindow(-1, 3), []);
  const [selectedDay, setSelectedDay] = useState(dateOptions[1]!.key);

  const [issueTarget, setIssueTarget] = useState<{ id: string; name: string } | null>(null);
  const [issueNote, setIssueNote] = useState('');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [medTitle, setMedTitle] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medTime, setMedTime] = useState('08:00');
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
        throw new Error('Add a personal schedule medicine first to log doses.');
      }
      const { error } = await mobileApi.POST('/v1/personal/routines/{id}/logs', {
        params: { path: { id: nextPendingMed.id } },
        body: {
          status,
          scheduledForIso: `${selectedDay}T09:00:00.000Z`,
        },
      });
      if (error) throw new Error('Could not record dose log.');
    },
    onSuccess: async (_, status) => {
      setFeedback(status === 'TAKEN' ? 'Dose recorded as taken.' : 'Dose marked missed.');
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
          mealTiming: 'AFTER_FOOD',
          reminderTimes: [medTime.trim() || '08:00'],
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          timezone: 'Asia/Kolkata',
          hideDetailsOnLockScreen,
          disclaimerAccepted: true,
        },
      });
      if (error || !data) throw new Error('Check title and HH:MM reminder format (e.g. 08:00).');
      return data;
    },
    onSuccess: async () => {
      setMedTitle('');
      setMedDose('');
      setAddModalOpen(false);
      setFeedback('Self-entered medicine reminder saved.');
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
      if (error) throw new Error('Please describe the discrepancy (at least 5 characters).');
    },
    onSuccess: async () => {
      setIssueTarget(null);
      setIssueNote('');
      setFeedback('Concern sent to your clinical pharmacy team for verification.');
      await queryClient.invalidateQueries({ queryKey: ['mobile-episode-tasks', episodeId] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const isExcludedForCaregiver = episodeMedsQuery.error instanceof ForbiddenScopeError;
  const statements = episodeMedsQuery.data?.statements ?? [];
  const discrepancies = episodeMedsQuery.data?.discrepancies ?? [];

  return (
    <View style={styles.screen}>
      <WellnestHeader />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow={episodeId ? 'YOUR CARE PLAN' : 'YOUR DAILY ROUTINE'}
          title="Medication center"
          subtitle="Schedules, reminders and dose history."
        />

        <DateChipRow options={dateOptions} selectedKey={selectedDay} onSelect={setSelectedDay} />

        <WellnestCard tone="peach" style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>Do not start, stop or change medicines on your own</Text>
          <Text style={styles.noticeBody}>
            Ask your care team before changing any prescribed medicine or dose timing.
          </Text>
        </WellnestCard>

        <View style={styles.navyDoseCard}>
          <Text style={styles.doseEyebrow}>{`${selectedDay}  /  DOSE LOG`}</Text>
          <Text style={styles.doseTitle}>
            {totalDosesToday > 0
              ? `${recordedCount} of ${totalDosesToday} personal doses recorded`
              : 'No personal schedule items yet'}
          </Text>
          <Text style={styles.doseSub}>
            {nextPendingMed
              ? `Scheduled ${nextPendingMed.reminderTimes[0] ?? '09:00'} · ${nextPendingMed.title}`
              : 'Tap "Add personal medicine" below to start your schedule'}
          </Text>
          <View style={styles.doseActionRow}>
            <View style={styles.flexOne}>
              <WellnestButton
                label="Mark taken"
                variant="mint"
                disabled={!nextPendingMed || logDoseMutation.isPending}
                onPress={() => logDoseMutation.mutate('TAKEN')}
              />
            </View>
            <View style={styles.flexOne}>
              <WellnestButton
                label="Mark missed"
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
              <Text style={styles.cardTitle}>Dose reminders</Text>
              <Text style={styles.cardMeta}>
                {privacyPrefs.privateNotifications
                  ? 'On · Privacy mode hides drug names on lock screen'
                  : 'On · Explicit medicine reminders'}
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
                <Text style={styles.cardTitle}>Medications hidden by patient privacy setting</Text>
              </View>
              <Text style={styles.cardMeta}>
                The patient enabled “Hide Meds” for this caregiver grant. Other permitted sections remain available.
              </Text>
            </WellnestCard>
          ) : (
            <View style={styles.sectionStack}>
              {discrepancies.length > 0 ? (
                <WellnestCard tone="peach">
                  <Text style={styles.discrepancyTitle}>
                    {`${discrepancies.length} medication difference(s) flagged for review`}
                  </Text>
                  <Text style={styles.noticeBody}>
                    Your pharmacist or clinician is verifying differences between your home list and hospital list.
                  </Text>
                </WellnestCard>
              ) : null}

              {statements.map((med) => (
                <WellnestCard key={med.id} tone="white">
                  <Text style={styles.medName}>{med.structuredFields.name}</Text>
                  <Text style={styles.medDose}>
                    {[med.structuredFields.strength, med.structuredFields.dose]
                      .filter(Boolean)
                      .join(' · ') || 'Dose details on discharge sheet'}
                  </Text>
                  <Text style={styles.medMeta}>
                    {[med.structuredFields.frequency, med.structuredFields.duration]
                      .filter(Boolean)
                      .join(' · ') || med.rawSourceText}
                  </Text>
                  <VerificationBadge
                    state={mapVerificationState(med.verificationState)}
                    labelOverride={
                      med.verificationState === 'VERIFIED'
                        ? med.verifierRole === 'PHARMACIST'
                          ? 'Confirmed by Pharmacist'
                          : 'Confirmed by Care Team'
                        : undefined
                    }
                  />
                  <WellnestButton
                    label="This looks wrong"
                    variant="outlined"
                    onPress={() =>
                      setIssueTarget({ id: med.id, name: med.structuredFields.name })
                    }
                  />
                </WellnestCard>
              ))}
            </View>
          )
        ) : null}

        <WellnestCard tone="white">
          <View style={styles.personalHeader}>
            <View style={styles.flexOne}>
              <Text style={styles.cardTitle}>My Personal Routine</Text>
              <Text style={styles.cardMeta}>Self-entered medicines for home reminders</Text>
            </View>
            <VerificationBadge state="SELF_ENTERED" />
          </View>

          {personalMeds.map((item) => (
            <View key={item.id} style={styles.personalMedRow}>
              <Text style={styles.medTitleSmall}>{item.title}</Text>
              <Text style={styles.cardMeta}>
                {`${item.doseOrDetail ? `${item.doseOrDetail} · ` : ''}Reminders: ${item.reminderTimes.join(', ')}`}
              </Text>
            </View>
          ))}

          <WellnestButton
            label="Add personal medicine"
            variant="outlined"
            onPress={() => setAddModalOpen(true)}
          />
        </WellnestCard>

        <Image
          source={careMedia.medicineEditorial}
          style={styles.editorialArtwork}
          resizeMode="cover"
          accessibilityLabel="Prepared medicine bottle and tablet blister pack on clean bedside table"
        />
      </ScrollView>

      <WellnestDialog
        visible={Boolean(issueTarget)}
        title={`Report concern: ${issueTarget?.name ?? ''}`}
        subtitle="Explain if the medicine name, strength, or timing differs from what your doctor discussed."
        primaryLabel={reportIssueMutation.isPending ? 'Sending...' : 'Send concern to clinic'}
        primaryDisabled={issueNote.trim().length < 5 || reportIssueMutation.isPending}
        onPrimaryPress={() => reportIssueMutation.mutate()}
        secondaryLabel="Cancel"
        onSecondaryPress={() => setIssueTarget(null)}
        onRequestClose={() => setIssueTarget(null)}
      >
        <WellnestInput
          value={issueNote}
          onChangeText={setIssueNote}
          multiline
          placeholder="Example: Doctor asked me to stop the evening dose..."
          accessibilityLabel="Medication issue description"
        />
      </WellnestDialog>

      <WellnestDialog
        visible={addModalOpen}
        title="Add personal medicine"
        subtitle="Self-entered reminders do not replace clinical discharge orders."
        primaryLabel={addPersonalMedMutation.isPending ? 'Saving...' : 'Save medicine reminder'}
        primaryDisabled={medTitle.trim().length < 2 || addPersonalMedMutation.isPending}
        onPrimaryPress={() => addPersonalMedMutation.mutate()}
        secondaryLabel="Cancel"
        onSecondaryPress={() => setAddModalOpen(false)}
        onRequestClose={() => setAddModalOpen(false)}
      >
        <WellnestInput
          value={medTitle}
          onChangeText={setMedTitle}
          placeholder="Medicine name (e.g. Metformin 500 mg)"
          accessibilityLabel="Medicine name"
        />
        <WellnestInput
          value={medDose}
          onChangeText={setMedDose}
          placeholder="Dose / instructions (e.g. 1 tablet after meal)"
          accessibilityLabel="Dose and instructions"
        />
        <WellnestInput
          value={medTime}
          onChangeText={setMedTime}
          placeholder="Daily reminder time HH:MM (e.g. 08:00)"
          accessibilityLabel="Daily reminder time"
        />
        <View style={styles.switchHeader}>
          <Text style={styles.cardMeta}>Hide medicine name on phone lock screen</Text>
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
    gap: 3,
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
  personalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  personalMedRow: {
    borderTopWidth: 1,
    borderTopColor: mobileTheme.colors.border,
    paddingTop: 8,
    gap: 2,
  },
  medTitleSmall: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.navy,
  },
  editorialArtwork: {
    width: '100%',
    height: 106,
    borderRadius: mobileTheme.radii.lg,
    marginTop: 2,
  },
});
