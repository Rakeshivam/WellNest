import { useRouter } from 'expo-router';
import { Bookmark, Heart, Users } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import {
  ActionListRow,
  PageIntro,
  WellnestButton,
  WellnestCard,
  WellnestSwitchRow,
} from '@/components/ui/Controls';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { useMobileI18n } from '@/lib/i18n';
import { useMyEpisodesQuery } from '@/lib/queries';
import { mobileTheme } from '@/theme/tokens';

/**
 * Account profile, reminder notification privacy, caregiver sharing, pure EN/HI
 * language preferences, and device wipe / sign-out controls.
 */
export default function ProfileAndSettingsScreen() {
  const router = useRouter();
  const { actor, privacyPrefs, updatePrivacyPrefs, signOut } = useMobileAuth();
  const { lang, copy, setLanguage } = useMobileI18n();
  const myEpisodesQuery = useMyEpisodesQuery(Boolean(actor));

  const primaryFacility =
    myEpisodesQuery.data?.[0]?.facilityName ?? copy.secondary.personalWorkspaceLabel;
  const accountLabel =
    myEpisodesQuery.data && myEpisodesQuery.data.length > 0
      ? copy.secondary.hospitalAccountKind
      : copy.secondary.personalAccountKind;

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack showLanguageToggle={false} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow={copy.secondary.profileEyebrow}
          title={copy.secondary.profileTitle}
          subtitle={copy.secondary.profileSub}
        />

        <View style={styles.navySummary}>
          <Text style={styles.summaryName}>{actor?.fullName ?? 'Wellnest'}</Text>
          <Text style={styles.summaryMeta}>{`${accountLabel} · ${primaryFacility}`}</Text>
        </View>

        <ActionListRow
          icon={<Users size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title={copy.secondary.patientProfileTitle}
          subtitle={copy.secondary.patientProfileSub}
          onPress={() => router.push('/(auth)/invite')}
        />

        <WellnestCard tone="white" style={styles.switchCard}>
          <WellnestSwitchRow
            title={copy.secondary.careRemindersTitle}
            subtitle={copy.secondary.careRemindersSub}
            value={privacyPrefs.privateNotifications}
            onValueChange={(next) => void updatePrivacyPrefs({ privateNotifications: next })}
          />
        </WellnestCard>

        <ActionListRow
          icon={<Bookmark size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title={copy.secondary.privacyOfflineTitle}
          subtitle={copy.secondary.privacyOfflineSub}
          onPress={() => router.push('/privacy')}
        />

        <ActionListRow
          icon={<Users size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title={copy.secondary.caregiversTitle}
          subtitle={copy.secondary.caregiversSub}
          onPress={() => router.push('/(patient)/caregivers')}
        />

        <ActionListRow
          icon={<Heart size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title={copy.secondary.trackerTitle}
          subtitle={copy.secondary.trackerSub}
          onPress={() => router.push('/tracker')}
        />

        <WellnestCard tone="white">
          <Text style={styles.langLabel}>{copy.secondary.languageLabel}</Text>
          <View style={styles.langRow}>
            {(
              [
                { code: 'en', label: 'English' },
                { code: 'hi', label: 'हिन्दी' },
              ] as const
            ).map((opt) => {
              const active = lang === opt.code;
              return (
                <Pressable
                  key={opt.code}
                  accessibilityRole="button"
                  onPress={() => void setLanguage(opt.code)}
                  style={[styles.langChip, active && styles.langChipActive]}
                >
                  <Text style={[styles.langText, active && styles.langTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </WellnestCard>

        <WellnestButton
          label={copy.secondary.signOutBtn}
          variant="dangerOutline"
          onPress={() => {
            void signOut().then(() => {
              router.replace('/(auth)/invite');
            });
          }}
        />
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
  navySummary: {
    backgroundColor: mobileTheme.colors.navy,
    borderRadius: mobileTheme.radii.lg,
    padding: 16,
    gap: 4,
  },
  summaryName: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 22,
    color: mobileTheme.colors.textInverse,
  },
  summaryMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.mint,
  },
  switchCard: {
    paddingVertical: 10,
  },
  langLabel: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.navy,
  },
  langRow: {
    flexDirection: 'row',
    gap: 8,
  },
  langChip: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: mobileTheme.colors.borderStrong,
    backgroundColor: mobileTheme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langChipActive: {
    backgroundColor: mobileTheme.colors.navy,
    borderColor: mobileTheme.colors.navy,
  },
  langText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.navy,
  },
  langTextActive: {
    color: mobileTheme.colors.textInverse,
  },
});
