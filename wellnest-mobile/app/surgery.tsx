import { useFocusEffect } from 'expo-router';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import {
  PageIntro,
  WellnestCard,
  WellnestCheckboxRow,
} from '@/components/ui/Controls';
import { ListenButton } from '@/components/ui/ListenButton';
import { SurgeryIllustration } from '@/components/ui/SurgeryIllustration';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { getLocaleTag, useMobileI18n } from '@/lib/i18n';
import { useEpisodeCarePlanQuery, useMyEpisodesQuery } from '@/lib/queries';
import {
  type CompanionChecklistState,
  DEFAULT_CHECKLIST_STATE,
} from '@/services/storage/companionStore';
import { expoCompanionStore } from '@/services/storage/expoStores';
import { mobileTheme } from '@/theme/tokens';

/**
 * Hospital procedure preparation screen driven strictly by the active linked
 * hospital care episode (renders an honest empty notice when no clinic is linked).
 */
export default function UpcomingSurgeryScreen() {
  const { actor, selectedEpisodeId } = useMobileAuth();
  const { lang, copy } = useMobileI18n();
  const localeTag = getLocaleTag(lang);
  const [checklist, setChecklist] = useState<CompanionChecklistState>(DEFAULT_CHECKLIST_STATE);
  const [expanded, setExpanded] = useState(false);

  const myEpisodesQuery = useMyEpisodesQuery(Boolean(actor));
  const episodeId = selectedEpisodeId ?? myEpisodesQuery.data?.[0]?.episodeId ?? null;
  const carePlanQuery = useEpisodeCarePlanQuery(episodeId);

  useFocusEffect(
    useCallback(() => {
      void expoCompanionStore.getChecklistState().then(setChecklist);
    }, []),
  );

  const toggleItem = async (
    field: 'surgeryRideDone' | 'surgeryDocumentsDone' | 'surgeryInstructionsDone',
  ) => {
    const next = await expoCompanionStore.updateChecklistState({
      [field]: !checklist[field],
    });
    setChecklist(next);
  };

  const liveEpisode = carePlanQuery.data?.liveData?.episode ?? null;
  const cachedPlan = carePlanQuery.data?.cachedSnapshot ?? null;
  const facilityName = liveEpisode?.facilityName ?? cachedPlan?.facilityName ?? null;
  const pathwayLabel = liveEpisode?.pathway ?? cachedPlan?.reasonForVisitApproved ?? null;
  const nextFollowUp = carePlanQuery.data?.liveData?.followUps[0] ?? null;

  const scheduledDateText = nextFollowUp?.appointmentAt
    ? new Date(nextFollowUp.appointmentAt).toLocaleString(localeTag, {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : pathwayLabel ?? '';

  const completedCount =
    (checklist.surgeryRideDone ? 1 : 0) +
    (checklist.surgeryDocumentsDone ? 1 : 0) +
    (checklist.surgeryInstructionsDone ? 1 : 0);

  const clinicNotes =
    carePlanQuery.data?.liveData?.instructions.map((item) => item.approvedText).join('\n• ') ??
    nextFollowUp?.contactInstructions ??
    null;

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow={copy.secondary.surgeryEyebrow}
          title={copy.secondary.surgeryScreenTitle}
          subtitle={copy.secondary.surgeryScreenSub}
        />

        {!facilityName ? (
          <WellnestCard tone="mint">
            <Text style={styles.emptyTitle}>{copy.secondary.surgeryNoClinicTitle}</Text>
            <Text style={styles.emptyBody}>{copy.secondary.surgeryNoClinicBody}</Text>
          </WellnestCard>
        ) : (
          <>
            <View style={styles.navyCountdownCard}>
              <View style={styles.countdownCopy}>
                {scheduledDateText ? (
                  <Text style={styles.countdownEyebrow}>{scheduledDateText.toUpperCase()}</Text>
                ) : null}
                <Text style={styles.countdownTitle}>{facilityName}</Text>
                {pathwayLabel ? <Text style={styles.countdownSub}>{pathwayLabel}</Text> : null}
              </View>
              <SurgeryIllustration />
            </View>

            <Text style={styles.sectionTitle}>
              {lang === 'hi' ? 'तैयारी सूची' : 'Preparation checklist'}
            </Text>
            <Text style={styles.progressLabel}>
              {lang === 'hi'
                ? `3 में से ${completedCount} चरण पूरे`
                : `${completedCount} of 3 steps checked`}
            </Text>

            <WellnestCard tone="white">
              <WellnestCheckboxRow
                title={lang === 'hi' ? 'आने-जाने का वाहन तय करें' : 'Confirm your ride'}
                subtitle={
                  lang === 'hi'
                    ? 'अस्पताल से आने-जाने के लिए परिवार की सवारी तय करें'
                    : 'Arrange pickup or return ride with family'
                }
                checked={checklist.surgeryRideDone}
                onToggle={() => void toggleItem('surgeryRideDone')}
              />
              <WellnestCheckboxRow
                title={lang === 'hi' ? 'कागज़ और रिपोर्ट साथ रखें' : 'Pack your documents'}
                subtitle={
                  lang === 'hi'
                    ? 'पहचान पत्र, पुरानी जांच रिपोर्ट और अस्पताल की पट्टी'
                    : 'Photo ID, previous test reports, and hospital papers'
                }
                checked={checklist.surgeryDocumentsDone}
                onToggle={() => void toggleItem('surgeryDocumentsDone')}
              />
              <WellnestCheckboxRow
                title={lang === 'hi' ? 'डॉक्टर के नियम पढ़ें' : 'Review clinic instructions'}
                subtitle={
                  lang === 'hi'
                    ? 'खाने-पीने और सुबह की गोली के नियम पक्के करें'
                    : 'Confirm fasting and morning medicine rules with your care team'
                }
                checked={checklist.surgeryInstructionsDone}
                onToggle={() => void toggleItem('surgeryInstructionsDone')}
              />
            </WellnestCard>

            {clinicNotes ? (
              <WellnestCard tone="white">
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setExpanded((prev) => !prev)}
                  style={styles.expandHeader}
                >
                  <View style={styles.flexOne}>
                    <Text style={styles.expandTitle}>
                      {lang === 'hi' ? 'अस्पताल द्वारा दिए गए निर्देश' : 'Clinic instructions'}
                    </Text>
                    <Text style={styles.expandSub}>
                      {expanded
                        ? lang === 'hi'
                          ? 'बंद करने के लिए छुएँ'
                          : 'Tap to collapse'
                        : lang === 'hi'
                          ? 'पूरे निर्देश देखने के लिए छुएँ'
                          : 'Tap to expand hospital notes'}
                    </Text>
                  </View>
                  {expanded ? (
                    <ChevronDown size={20} color={mobileTheme.colors.teal} />
                  ) : (
                    <ChevronRight size={20} color={mobileTheme.colors.teal} />
                  )}
                </Pressable>

                {expanded ? (
                  <View style={styles.expandedContent}>
                    <Text style={styles.expandedText}>{`• ${clinicNotes}`}</Text>
                    <ListenButton textToRead={clinicNotes} compact />
                  </View>
                ) : null}
              </WellnestCard>
            ) : null}
          </>
        )}
      </ScrollView>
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
  emptyTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 17,
    color: mobileTheme.colors.navy,
  },
  emptyBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.textBody,
  },
  navyCountdownCard: {
    backgroundColor: mobileTheme.colors.navy,
    borderRadius: mobileTheme.radii.lg,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  countdownCopy: {
    flex: 1,
    gap: 4,
  },
  countdownEyebrow: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.3,
    color: mobileTheme.colors.mint,
  },
  countdownTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 21,
    lineHeight: 27,
    color: mobileTheme.colors.textInverse,
  },
  countdownSub: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
    color: mobileTheme.colors.mint,
  },
  sectionTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  progressLabel: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.teal,
    marginTop: -6,
  },
  expandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  flexOne: {
    flex: 1,
    gap: 2,
  },
  expandTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.navy,
  },
  expandSub: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  expandedContent: {
    borderTopWidth: 1,
    borderTopColor: mobileTheme.colors.border,
    paddingTop: 10,
    gap: 10,
  },
  expandedText: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 21,
    color: mobileTheme.colors.textBody,
  },
});
