import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import {
  ActionListRow,
  DateChipRow,
  PageIntro,
  WellnestButton,
  WellnestCard,
} from '@/components/ui/Controls';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { mobileApi } from '@/lib/api';
import { buildDateWindow } from '@/lib/dateUtils';
import {
  useEpisodeCarePlanQuery,
  useEpisodeOverviewQuery,
  useMyEpisodesQuery,
  usePersonalRoutinesQuery,
} from '@/lib/queries';
import { careMedia, mobileTheme } from '@/theme/tokens';

/**
 * Clinic follow-up appointments view and reminder booking flow synced with
 * hospital care plans and personal routines.
 */
export default function DoctorAppointmentsScreen() {
  const queryClient = useQueryClient();
  const { actor, selectedEpisodeId } = useMobileAuth();

  const dateOptions = useMemo(() => buildDateWindow(5, 3), []);
  const [selectedDay, setSelectedDay] = useState(dateOptions[0]!.key);
  const [bookingSlot, setBookingSlot] = useState<{
    timeLabel: string;
    hhmm: string;
    mode: string;
  } | null>(null);
  const [visitDetailsOpen, setVisitDetailsOpen] = useState(false);
  const [bookingConfirmedMsg, setBookingConfirmedMsg] = useState<string | null>(null);

  const myEpisodesQuery = useMyEpisodesQuery(Boolean(actor));
  const episodeId = selectedEpisodeId ?? myEpisodesQuery.data?.[0]?.episodeId ?? null;
  const overviewQuery = useEpisodeOverviewQuery(episodeId);
  const carePlanQuery = useEpisodeCarePlanQuery(episodeId);
  const routinesQuery = usePersonalRoutinesQuery(Boolean(actor));

  const saveAppointmentMutation = useMutation({
    mutationFn: async () => {
      if (!bookingSlot) throw new Error('Select a time slot first.');
      const { data, error } = await mobileApi.POST('/v1/personal/routines', {
        body: {
          kind: 'APPOINTMENT',
          title: `${bookingSlot.mode} · ${selectedDay}`,
          doseOrDetail: `${overviewQuery.data?.leadClinicianName ?? 'Care Team'} at ${bookingSlot.timeLabel}`,
          mealTiming: 'ANYTIME',
          reminderTimes: [bookingSlot.hhmm],
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          timezone: 'Asia/Kolkata',
          hideDetailsOnLockScreen: true,
          disclaimerAccepted: true,
        },
      });
      if (error || !data) throw new Error('Could not save follow-up reminder.');
      return data;
    },
    onSuccess: async () => {
      const summary = `${selectedDay} at ${bookingSlot?.timeLabel ?? ''} (${bookingSlot?.mode ?? ''})`;
      setBookingSlot(null);
      setBookingConfirmedMsg(`Saved follow-up request for ${summary}.`);
      await queryClient.invalidateQueries({ queryKey: ['mobile-personal-routines'] });
    },
    onError: (err: Error) => {
      setBookingSlot(null);
      setBookingConfirmedMsg(err.message);
    },
  });

  const clinicFollowUps = carePlanQuery.data?.liveData?.followUps ?? [];
  const personalVisits = (routinesQuery.data?.items ?? []).filter(
    (item) => item.kind === 'APPOINTMENT',
  );
  const nextClinicVisit = clinicFollowUps[0];

  const clinicianName = overviewQuery.data?.leadClinicianName ?? 'Dr Meera Shah';
  const facilityName = overviewQuery.data?.facilityName ?? 'Lotus Clinic';

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="CARE THAT CONTINUES"
          title="Doctor appointments"
          subtitle="See upcoming visits or choose a time."
        />

        <WellnestCard tone="white">
          <Text style={styles.upcomingEyebrow}>UPCOMING VISIT</Text>
          <View style={styles.clinicianRow}>
            <Image
              source={careMedia.doctorPortrait}
              style={styles.portrait}
              accessibilityLabel="Clinician portrait"
            />
            <View style={styles.flexOne}>
              <Text style={styles.clinicianName}>
                {nextClinicVisit?.providerRef ?? clinicianName}
              </Text>
              <Text style={styles.visitMeta}>
                {nextClinicVisit
                  ? `${nextClinicVisit.locationText} · ${nextClinicVisit.bookingStatus}`
                  : `Post-discharge check-in · ${facilityName}`}
              </Text>
            </View>
          </View>
          <WellnestButton label="View visit" onPress={() => setVisitDetailsOpen(true)} />
        </WellnestCard>

        {bookingConfirmedMsg ? (
          <WellnestCard tone="mint">
            <Text style={styles.confirmedText}>{bookingConfirmedMsg}</Text>
          </WellnestCard>
        ) : null}

        <Text style={styles.sectionTitle}>Book a follow-up</Text>

        <DateChipRow options={dateOptions} selectedKey={selectedDay} onSelect={setSelectedDay} />

        <Text style={styles.selectedDateText}>{`Selected appointment date: ${selectedDay}`}</Text>

        <ActionListRow
          icon={<Calendar size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title="10:30 AM"
          subtitle="In-person follow-up"
          onPress={() =>
            setBookingSlot({ timeLabel: '10:30 AM', hhmm: '10:30', mode: 'In-person follow-up' })
          }
        />

        <ActionListRow
          icon={<Calendar size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title="2:30 PM"
          subtitle="Video consultation"
          onPress={() =>
            setBookingSlot({ timeLabel: '2:30 PM', hhmm: '14:30', mode: 'Video consultation' })
          }
        />

        <Text style={styles.footerHint}>Select a time, then review before confirming.</Text>

        {personalVisits.length > 0 ? (
          <WellnestCard tone="white">
            <Text style={styles.upcomingEyebrow}>SAVED APPOINTMENT REMINDERS</Text>
            {personalVisits.map((visit) => (
              <View key={visit.id} style={styles.savedRow}>
                <Text style={styles.clinicianNameSmall}>{visit.title}</Text>
                <Text style={styles.visitMeta}>{visit.doseOrDetail ?? visit.reminderTimes.join(', ')}</Text>
              </View>
            ))}
          </WellnestCard>
        ) : null}
      </ScrollView>

      <WellnestDialog
        visible={Boolean(bookingSlot)}
        title="Review follow-up booking"
        subtitle={
          bookingSlot
            ? `${selectedDay} · ${bookingSlot.timeLabel} (${bookingSlot.mode}) with ${clinicianName} at ${facilityName}`
            : undefined
        }
        primaryLabel={saveAppointmentMutation.isPending ? 'Saving...' : 'Confirm booking'}
        onPrimaryPress={() => saveAppointmentMutation.mutate()}
        secondaryLabel="Cancel"
        onSecondaryPress={() => setBookingSlot(null)}
        onRequestClose={() => setBookingSlot(null)}
      />

      <WellnestDialog
        visible={visitDetailsOpen}
        title="Upcoming Visit Instructions"
        subtitle={`${nextClinicVisit?.providerRef ?? clinicianName} · ${facilityName}`}
        primaryLabel="Done"
        onPrimaryPress={() => setVisitDetailsOpen(false)}
        onRequestClose={() => setVisitDetailsOpen(false)}
      >
        <Text style={styles.modalBody}>
          {nextClinicVisit?.contactInstructions ??
            'Bring your printed discharge folder, current medicines, and wound care log to reception 15 minutes early.'}
        </Text>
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
    paddingTop: 8,
    paddingBottom: 32,
    gap: 11,
  },
  upcomingEyebrow: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.3,
    color: mobileTheme.colors.teal,
  },
  clinicianRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  portrait: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  flexOne: {
    flex: 1,
    gap: 2,
  },
  clinicianName: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  clinicianNameSmall: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.navy,
  },
  visitMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  confirmedText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.teal,
  },
  sectionTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  selectedDateText: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  footerHint: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
  },
  savedRow: {
    borderTopWidth: 1,
    borderTopColor: mobileTheme.colors.border,
    paddingTop: 8,
    gap: 2,
  },
  modalBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.textBody,
  },
});
