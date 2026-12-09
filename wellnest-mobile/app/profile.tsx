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
import { useMyEpisodesQuery } from '@/lib/queries';
import { mobileTheme } from '@/theme/tokens';

/**
 * Account profile, reminder notification privacy, caregiver sharing, language
 * preferences, and device wipe / sign-out controls.
 */
export default function ProfileAndSettingsScreen() {
  const router = useRouter();
  const { actor, privacyPrefs, updatePrivacyPrefs, signOut } = useMobileAuth();
  const myEpisodesQuery = useMyEpisodesQuery(Boolean(actor));

  const primaryFacility = myEpisodesQuery.data?.[0]?.facilityName ?? 'Personal Wellnest Mode';

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="YOUR WELLNEST"
          title="Profile & settings"
          subtitle="Manage your preferences and privacy."
        />

        <View style={styles.navySummary}>
          <Text style={styles.summaryName}>{actor?.fullName ?? 'Wellnest Member'}</Text>
          <Text style={styles.summaryMeta}>{`${actor?.kind ?? 'PATIENT'} · ${primaryFacility}`}</Text>
        </View>

        <ActionListRow
          icon={<Users size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title="Patient profile"
          subtitle="Review onboarding information & DPDP choices"
          onPress={() => router.push('/(auth)/invite')}
        />

        <WellnestCard tone="white" style={styles.switchCard}>
          <WellnestSwitchRow
            title="Care reminders privacy"
            subtitle="Hide medicine names & details on lock screen"
            value={privacyPrefs.privateNotifications}
            onValueChange={(next) => void updatePrivacyPrefs({ privateNotifications: next })}
          />
        </WellnestCard>

        <ActionListRow
          icon={<Bookmark size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title="Privacy & offline"
          subtitle="Private notifications and saved plan"
          onPress={() => router.push('/privacy')}
        />

        <ActionListRow
          icon={<Users size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title="Caregiver access"
          subtitle="Review family sharing permissions"
          onPress={() => router.push('/(patient)/caregivers')}
        />

        <ActionListRow
          icon={<Heart size={18} color={mobileTheme.colors.teal} strokeWidth={2.2} />}
          title="Health tracker"
          subtitle="View your recorded readings"
          onPress={() => router.push('/tracker')}
        />

        <WellnestCard tone="white">
          <Text style={styles.langLabel}>Display language</Text>
          <View style={styles.langRow}>
            {(
              [
                { code: 'en', label: 'English' },
                { code: 'hi', label: 'हिन्दी (Labels)' },
              ] as const
            ).map((opt) => {
              const active = privacyPrefs.preferredLanguage === opt.code;
              return (
                <Pressable
                  key={opt.code}
                  onPress={() => void updatePrivacyPrefs({ preferredLanguage: opt.code })}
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
          label="Sign out & wipe device"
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
