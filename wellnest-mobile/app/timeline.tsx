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
import { getLocaleTag, useMobileI18n } from '@/lib/i18n';
import {
  useEpisodeCarePlanQuery,
  useEpisodeTasksQuery,
  useMyEpisodesQuery,
  usePersonalRoutinesQuery,
} from '@/lib/queries';
import {
  type CompanionChecklistState,
  DEFAULT_CHECKLIST_STATE,
} from '@/services/storage/companionStore';
import { expoCompanionStore } from '@/services/storage/expoStores';
import { mobileTheme } from '@/theme/tokens';

/**
 * Recovery milestones derived strictly from linked hospital episodes, clinical
 * tasks, personal routines, and explicit follow-up completion toggles.
 */
export default function RecoveryTimelineScreen() {
  const { actor, selectedEpisodeId } = useMobileAuth();
  const { lang, copy } = useMobileI18n();
  const localeTag = getLocaleTag(lang);
  const [checklist, setChecklist] = useState<CompanionChecklistState>(DEFAULT_CHECKLIST_STATE);

  const myEpisodesQuery = useMyEpisodesQuery(Boolean(actor));
  const episodeId = selectedEpisodeId ?? myEpisodesQuery.data?.[0]?.episodeId ?? null;
  const carePlanQuery = useEpisodeCarePlanQuery(episodeId);
  const tasksQuery = useEpisodeTasksQuery(episodeId);
  const routinesQuery = usePersonalRoutinesQuery(Boolean(actor));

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

  const episode = carePlanQuery.data?.liveData?.episode ?? null;
  const currentVersion = carePlanQuery.data?.liveData?.currentVersion ?? null;
  const clinicTasks = tasksQuery.data?.tasks ?? [];
  const personalItems = routinesQuery.data?.items ?? [];

  const milestones: Array<{ title: string; subtitle: string; done: boolean }> = [];
  if (episode) {
    milestones.push({
      title: lang === 'hi' ? 'अस्पताल से छुट्टी जुड़ी' : 'Hospital care linked',
      subtitle: `${episode.facilityName} · ${new Date(episode.startedAt).toLocaleDateString(localeTag)}`,
      done: true,
    });
  }
  if (currentVersion) {
    milestones.push({
      title: lang === 'hi' ? `देखभाल प्लान संस्करण ${currentVersion.versionNumber}` : `Doctor care plan v${currentVersion.versionNumber}`,
      subtitle: currentVersion.publishedAt
        ? new Date(currentVersion.publishedAt).toLocaleDateString(localeTag)
        : copy.verification.CLINICIAN_CONFIRMED,
      done: Boolean(carePlanQuery.data?.liveData?.currentAcknowledgement),
    });
  }
  for (const task of clinicTasks.slice(0, 4)) {
    const done = task.status === 'PATIENT_COMPLETED' || task.status === 'STAFF_VERIFIED';
    milestones.push({
      title: task.title,
      subtitle: done
        ? lang === 'hi'
          ? 'पूरा हुआ'
          : 'Completed'
        : lang === 'hi'
          ? 'बाकी है'
          : 'Pending',
      done,
    });
  }
  if (milestones.length === 0 && personalItems.length > 0) {
    milestones.push({
      title: lang === 'hi' ? 'व्यक्तिगत दिनचर्या शुरू हुई' : 'Personal routine started',
      subtitle: `${personalItems.length} ${lang === 'hi' ? 'सक्रिय आइटम' : 'active item(s)'}`,
      done: true,
    });
  }

  const doneCount = milestones.filter((m) => m.done).length + (checklist.milestoneFollowUpDone ? 1 : 0);
  const totalCount = milestones.length + (episode ? 1 : 0);
  const progressPercent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow={copy.secondary.timelineEyebrow}
          title={copy.secondary.timelineScreenTitle}
          subtitle={copy.secondary.timelineScreenSub}
        />

        <View style={styles.navyHeroCard}>
          <View style={styles.heroLeft}>
            <Text style={styles.heroEyebrow}>{copy.home.progressEyebrow}</Text>
            <Text style={styles.heroTitle}>
              {totalCount === 0
                ? copy.home.progressNoTasks
                : progressPercent >= 75
                  ? copy.home.progressSteady
                  : copy.home.progressStarted}
            </Text>
            <Text style={styles.heroSub}>
              {episode ? `${episode.facilityName} · ${episode.pathway}` : copy.secondary.personalWorkspaceLabel}
            </Text>
          </View>
          <ProgressRing percent={progressPercent} />
        </View>

        {milestones.length === 0 ? (
          <WellnestCard tone="mint">
            <Text style={styles.rowTitle}>{copy.secondary.timelineNoClinicTitle}</Text>
            <Text style={styles.rowSub}>{copy.secondary.timelineNoClinicBody}</Text>
          </WellnestCard>
        ) : (
          milestones.map((milestone, idx) => (
            <View key={`${milestone.title}-${idx}`} style={styles.milestoneRow}>
              <View style={styles.iconCircle}>
                <Calendar size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowTitle}>{milestone.title}</Text>
                <Text style={styles.rowSub}>{milestone.subtitle}</Text>
              </View>
            </View>
          ))
        )}

        {episode ? (
          <WellnestCard tone="white" style={styles.checkboxCard}>
            <WellnestCheckboxRow
              title={lang === 'hi' ? 'फॉलो-अप जाँच पूरी हुई' : 'Follow-up check-in complete'}
              subtitle={
                lang === 'hi'
                  ? 'अस्पताल के बाद पहली जाँच होने पर निशान लगाएँ'
                  : 'Mark when your post-discharge clinic check-in is complete'
              }
              checked={checklist.milestoneFollowUpDone}
              onToggle={() => void toggleFollowUp()}
            />
          </WellnestCard>
        ) : null}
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
});
