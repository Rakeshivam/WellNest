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
import { ListenButton } from '@/components/ui/ListenButton';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { mobileApi } from '@/lib/api';
import { buildDateWindow } from '@/lib/dateUtils';
import { getLocaleTag, useMobileI18n } from '@/lib/i18n';
import {
  useEpisodeCarePlanQuery,
  useEpisodeOverviewQuery,
  useMyEpisodesQuery,
  usePersonalRoutinesQuery,
} from '@/lib/queries';
import { careMedia, mobileTheme } from '@/theme/tokens';

/**
 * Clinic follow-up appointments view and personal reminder scheduler synced with
 * linked hospital care plans and personal routines.
 */
export default function DoctorAppointmentsScreen() {
  const queryClient = useQueryClient();
  const { actor, selectedEpisodeId } = useMobileAuth();
  const { lang, copy } = useMobileI18n();
  const localeTag = getLocaleTag(lang);

  const dateOptions = useMemo(() => buildDateWindow(1, 3, new Date(), localeTag), [localeTag]);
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

  const clinicianName = overviewQuery.data?.leadClinicianName ?? null;
  const facilityName = overviewQuery.data?.facilityName ?? null;

  const saveAppointmentMutation = useMutation({
    mutationFn: async () => {
      if (!bookingSlot) throw new Error(lang === 'hi' ? 'पहले समय चुनें।' : 'Select a time slot first.');
      const targetDetail = clinicianName
        ? `${clinicianName} · ${bookingSlot.timeLabel}`
        : bookingSlot.timeLabel;
      const { data, error } = await mobileApi.POST('/v1/personal/routines', {
        body: {
          kind: 'APPOINTMENT',
          title: `${bookingSlot.mode} · ${selectedDay}`,
          doseOrDetail: targetDetail,
          mealTiming: 'ANYTIME',
          reminderTimes: [bookingSlot.hhmm],
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          timezone: 'Asia/Kolkata',
          hideDetailsOnLockScreen: true,
          disclaimerAccepted: true,
        },
      });
      if (error || !data) {
        throw new Error(
          lang === 'hi' ? 'अपॉइंटमेंट रिमाइंडर सहेजा नहीं जा सका।' : 'Could not save visit reminder.',
        );
      }
      return data;
    },
    onSuccess: async () => {
      const summary = `${selectedDay} · ${bookingSlot?.timeLabel ?? ''} (${bookingSlot?.mode ?? ''})`;
      setBookingSlot(null);
      setBookingConfirmedMsg(
        lang === 'hi'
          ? `भेंट की याद सहेजी गई: ${summary}`
          : `Saved visit reminder for ${summary}.`,
      );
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
  const nextClinicVisit = clinicFollowUps[0] ?? null;

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow={copy.secondary.appointmentsEyebrow}
          title={copy.secondary.appointmentsScreenTitle}
          subtitle={copy.secondary.appointmentsScreenSub}
        />

        {episodeId && nextClinicVisit ? (
          <WellnestCard tone="white">
            <Text style={styles.upcomingEyebrow}>
              {lang === 'hi' ? 'अस्पताल से तय अगली भेंट' : 'SCHEDULED CLINIC VISIT'}
            </Text>
            <View style={styles.clinicianRow}>
              <Image
                source={careMedia.doctorPortrait}
                style={styles.portrait}
                accessibilityLabel={nextClinicVisit.providerRef}
              />
              <View style={styles.flexOne}>
                <Text style={styles.clinicianName}>{nextClinicVisit.providerRef}</Text>
                <Text style={styles.visitMeta}>
                  {`${nextClinicVisit.locationText} · ${
                    nextClinicVisit.appointmentAt
                      ? new Date(nextClinicVisit.appointmentAt).toLocaleString(localeTag, {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : nextClinicVisit.bookingStatus
                  }`}
                </Text>
              </View>
            </View>
            <ListenButton
              textToRead={`${nextClinicVisit.providerRef}. ${nextClinicVisit.locationText}. ${nextClinicVisit.contactInstructions}`}
              compact
            />
            <WellnestButton
              label={lang === 'hi' ? 'विवरण देखें' : 'View instructions'}
              onPress={() => setVisitDetailsOpen(true)}
            />
          </WellnestCard>
        ) : (
          <WellnestCard tone="mint">
            <Text style={styles.clinicianNameSmall}>{copy.secondary.appointmentsNoClinicTitle}</Text>
            <Text style={styles.visitMeta}>{copy.secondary.appointmentsNoClinicBody}</Text>
          </WellnestCard>
        )}

        {bookingConfirmedMsg ? (
          <WellnestCard tone="mint">
            <Text style={styles.confirmedText}>{bookingConfirmedMsg}</Text>
          </WellnestCard>
        ) : null}

        <Text style={styles.sectionTitle}>{copy.secondary.bookPersonalReminderTitle}</Text>

        <DateChipRow options={dateOptions} selectedKey={selectedDay} onSelect={setSelectedDay} />

        <Text style={styles.selectedDateText}>
          {lang === 'hi' ? `चुनी गई तारीख: ${selectedDay}` : `Selected date: ${selectedDay}`}
        </Text>

        <ActionListRow
          icon={<Calendar size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title={lang === 'hi' ? 'सुबह 10:30' : '10:30 AM'}
          subtitle={lang === 'hi' ? 'अस्पताल में डॉक्टर से भेंट' : 'In-person clinic visit'}
          onPress={() =>
            setBookingSlot({
              timeLabel: lang === 'hi' ? 'सुबह 10:30' : '10:30 AM',
              hhmm: '10:30',
              mode: lang === 'hi' ? 'अस्पताल भेंट' : 'In-person clinic visit',
            })
          }
        />

        <ActionListRow
          icon={<Calendar size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title={lang === 'hi' ? 'दोपहर 2:30' : '2:30 PM'}
          subtitle={lang === 'hi' ? 'फ़ोन या वीडियो परामर्श' : 'Phone or video consultation'}
          onPress={() =>
            setBookingSlot({
              timeLabel: lang === 'hi' ? 'दोपहर 2:30' : '2:30 PM',
              hhmm: '14:30',
              mode: lang === 'hi' ? 'वीडियो परामर्श' : 'Phone or video consultation',
            })
          }
        />

        {personalVisits.length > 0 ? (
          <WellnestCard tone="white">
            <Text style={styles.upcomingEyebrow}>
              {lang === 'hi' ? 'आपकी सहेजी गई भेंट यादें' : 'SAVED VISIT REMINDERS'}
            </Text>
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
        title={copy.secondary.bookPersonalReminderTitle}
        subtitle={
          bookingSlot
            ? `${selectedDay} · ${bookingSlot.timeLabel} (${bookingSlot.mode})${facilityName ? ` · ${facilityName}` : ''}`
            : undefined
        }
        primaryLabel={saveAppointmentMutation.isPending ? copy.common.saving : copy.common.save}
        onPrimaryPress={() => saveAppointmentMutation.mutate()}
        secondaryLabel={copy.common.cancel}
        onSecondaryPress={() => setBookingSlot(null)}
        onRequestClose={() => setBookingSlot(null)}
      />

      <WellnestDialog
        visible={visitDetailsOpen}
        title={lang === 'hi' ? 'भेंट संबंधी निर्देश' : 'Visit Instructions'}
        subtitle={
          nextClinicVisit
            ? `${nextClinicVisit.providerRef}${facilityName ? ` · ${facilityName}` : ''}`
            : undefined
        }
        primaryLabel={copy.common.done}
        onPrimaryPress={() => setVisitDetailsOpen(false)}
        onRequestClose={() => setVisitDetailsOpen(false)}
      >
        <Text style={styles.modalBody}>
          {nextClinicVisit?.contactInstructions ??
            (lang === 'hi'
              ? 'अपने सभी पुराने रिपोर्ट कार्ड और चल रही दवाइयाँ साथ लेकर जाएँ।'
              : 'Carry your discharge summary, current medicines, and previous test reports.')}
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
    lineHeight: 19,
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
