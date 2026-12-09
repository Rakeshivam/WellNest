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
import { SurgeryIllustration } from '@/components/ui/SurgeryIllustration';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { useEpisodeCarePlanQuery, useMyEpisodesQuery } from '@/lib/queries';
import {
  type CompanionChecklistState,
  DEFAULT_CHECKLIST_STATE,
} from '@/services/storage/companionStore';
import { expoCompanionStore } from '@/services/storage/expoStores';
import { mobileTheme } from '@/theme/tokens';

/**
 * Upcoming procedure countdown, pre-operative checklist, and expandable preparation guide.
 */
export default function UpcomingSurgeryScreen() {
  const { actor, selectedEpisodeId } = useMobileAuth();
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

  const completedCount =
    (checklist.surgeryRideDone ? 1 : 0) +
    (checklist.surgeryDocumentsDone ? 1 : 0) +
    (checklist.surgeryInstructionsDone ? 1 : 0);

  const facilityName =
    carePlanQuery.data?.liveData?.episode.facilityName ??
    carePlanQuery.data?.cachedSnapshot?.facilityName ??
    'Lotus Clinic';

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="PREPARE WITH CONFIDENCE"
          title="Upcoming surgery"
          subtitle="Keep your clinic’s instructions close."
        />

        <View style={styles.navyCountdownCard}>
          <View style={styles.countdownCopy}>
            <Text style={styles.countdownEyebrow}>24 JUN / 08:30</Text>
            <Text style={styles.countdownTitle}>Preparation window</Text>
            <Text style={styles.countdownSub}>{`Planned procedure · ${facilityName}`}</Text>
          </View>
          <SurgeryIllustration />
        </View>

        <Text style={styles.sectionTitle}>Preparation checklist</Text>
        <Text style={styles.progressLabel}>{`${completedCount} of 3 steps checked`}</Text>

        <WellnestCard tone="white">
          <WellnestCheckboxRow
            title="Confirm your ride"
            subtitle="Caregiver pickup or return ride arranged"
            checked={checklist.surgeryRideDone}
            onToggle={() => void toggleItem('surgeryRideDone')}
          />
          <WellnestCheckboxRow
            title="Pack your documents"
            subtitle="Photo ID, previous reports, and clinic paperwork"
            checked={checklist.surgeryDocumentsDone}
            onToggle={() => void toggleItem('surgeryDocumentsDone')}
          />
          <WellnestCheckboxRow
            title="Review clinic instructions"
            subtitle="Confirm fasting and medication rules with your care team"
            checked={checklist.surgeryInstructionsDone}
            onToggle={() => void toggleItem('surgeryInstructionsDone')}
          />
        </WellnestCard>

        <WellnestCard tone="white">
          <Pressable
            accessibilityRole="button"
            onPress={() => setExpanded((prev) => !prev)}
            style={styles.expandHeader}
          >
            <View style={styles.flexOne}>
              <Text style={styles.expandTitle}>Recovery instructions</Text>
              <Text style={styles.expandSub}>
                {expanded ? 'Tap to collapse' : 'Tap to expand clinic preparation notes'}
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
              <Text style={styles.expandedText}>
                • Stop food and fluids only at the exact time printed on your hospital pre-op sheet.{"\n"}
                • Ask your surgeon or anaesthetist which morning tablets to take with a sip of water.{"\n"}
                • Bring all home medicines in their original labelled blister packs on admission.
              </Text>
            </View>
          ) : null}
        </WellnestCard>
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
    fontSize: 22,
    lineHeight: 28,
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
  },
  expandedText: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 21,
    color: mobileTheme.colors.textBody,
  },
});
