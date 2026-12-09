import { useFocusEffect } from 'expo-router';
import { Calendar } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import {
  PageIntro,
  WellnestCard,
  WellnestCheckboxRow,
} from '@/components/ui/Controls';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { useEpisodeCarePlanQuery, useMyEpisodesQuery } from '@/lib/queries';
import {
  type CompanionChecklistState,
  DEFAULT_CHECKLIST_STATE,
} from '@/services/storage/companionStore';
import { expoCompanionStore } from '@/services/storage/expoStores';
import { mobileTheme } from '@/theme/tokens';

/**
 * Chronological recovery milestones, interactive check-in tracking, and streak achievement.
 */
export default function RecoveryTimelineScreen() {
  const { actor, selectedEpisodeId } = useMobileAuth();
  const [checklist, setChecklist] = useState<CompanionChecklistState>(DEFAULT_CHECKLIST_STATE);

  const myEpisodesQuery = useMyEpisodesQuery(Boolean(actor));
  const episodeId = selectedEpisodeId ?? myEpisodesQuery.data?.[0]?.episodeId ?? null;
  const carePlanQuery = useEpisodeCarePlanQuery(episodeId);

  useFocusEffect(
    useCallback(() => {
      void expoCompanionStore.getChecklistState().then(setChecklist);
    }, []),
  );

  const toggleFollowUp = async () => {
    const next = await expoCompanionStore.updateChecklistState({
      milestoneFollowUpDone: !checklist.milestoneFollowUpDone,
    });
    setChecklist(next);
  };

  const pathway =
    carePlanQuery.data?.liveData?.episode.pathway ??
    carePlanQuery.data?.cachedSnapshot?.facilityName ??
    'Home recovery plan';

  const completedMilestones = 3 + (checklist.milestoneFollowUpDone ? 1 : 0);
  const progressPercent = Math.round((completedMilestones / 4) * 100);

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="THE RECOVERY PATH"
          title="Recovery timeline"
          subtitle="See your milestones, one day at a time."
        />

        <View style={styles.navyHeroCard}>
          <View style={styles.heroLeft}>
            <Text style={styles.heroEyebrow}>WEEK 02 / REBUILD</Text>
            <Text style={styles.heroTitle}>
              {progressPercent === 100 ? 'All milestones reached' : 'Consistent recovery'}
            </Text>
            <Text style={styles.heroSub}>{pathway}</Text>
          </View>
          <ProgressRing percent={progressPercent} />
        </View>

        <Text style={styles.sectionTitle}>Your milestones</Text>

        {[
          { title: 'Discharged home', subtitle: '04 Jun · Completed' },
          { title: 'First wound review', subtitle: '07 Jun · Completed' },
          { title: 'One week at home', subtitle: '11 Jun · Completed' },
        ].map((milestone) => (
          <View key={milestone.title} style={styles.milestoneRow}>
            <View style={styles.iconCircle}>
              <Calendar size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.rowTitle}>{milestone.title}</Text>
              <Text style={styles.rowSub}>{milestone.subtitle}</Text>
            </View>
          </View>
        ))}

        <WellnestCard tone="white" style={styles.checkboxCard}>
          <WellnestCheckboxRow
            title="Follow-up check-in"
            subtitle="Mark when your post-discharge check-in is complete"
            checked={checklist.milestoneFollowUpDone}
            onToggle={() => void toggleFollowUp()}
          />
        </WellnestCard>

        <WellnestCard tone="mint">
          <Text style={styles.achievementEyebrow}>ACHIEVEMENT UNLOCKED</Text>
          <Text style={styles.achievementTitle}>First week at home</Text>
          <Text style={styles.achievementBody}>
            Seven days of showing up steadily for your recovery routine.
          </Text>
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
    fontSize: 21,
    lineHeight: 27,
    color: mobileTheme.colors.textInverse,
  },
  heroSub: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.mint,
  },
  sectionTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
    marginTop: 2,
  },
  milestoneRow: {
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    borderRadius: mobileTheme.radii.lg,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: mobileTheme.colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.navy,
  },
  rowSub: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  checkboxCard: {
    paddingVertical: 8,
  },
  achievementEyebrow: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: mobileTheme.colors.teal,
  },
  achievementTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  achievementBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    color: mobileTheme.colors.textBody,
  },
});
