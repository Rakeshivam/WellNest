import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import {
  PageIntro,
  WellnestButton,
  WellnestCard,
  WellnestSwitchRow,
} from '@/components/ui/Controls';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { buildPrivateLockScreenNotificationPreview } from '@/services/notifications/privacyPushHandler';
import { getBiometricCapability } from '@/services/security/deviceSecurity';
import { type CachedCarePlanSnapshot } from '@/services/storage/encryptedPlanCache';
import { expoEncryptedPlanCache } from '@/services/storage/expoStores';
import { mobileTheme } from '@/theme/tokens';

/**
 * Offline encrypted plan cache inspector, Android zero-PHI lock-screen preview,
 * biometric unlock toggle, screenshot privacy switch, and one-tap device wipe.
 */
export default function OfflineAndPushPrivacyScreen() {
  const router = useRouter();
  const { privacyPrefs, updatePrivacyPrefs } = useMobileAuth();

  const [cachedPlans, setCachedPlans] = useState<CachedCarePlanSnapshot[]>([]);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [inspectPlan, setInspectPlan] = useState<CachedCarePlanSnapshot | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadCacheAndDevice = useCallback(async () => {
    const [plans, bioCap] = await Promise.all([
      expoEncryptedPlanCache.listConfirmedPlans(),
      getBiometricCapability(),
    ]);
    setCachedPlans(plans);
    setBiometricAvailable(bioCap.available && bioCap.enrolled);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadCacheAndDevice();
    }, [loadCacheAndDevice]),
  );

  const latestCached = cachedPlans[0] ?? null;
  const preview = buildPrivateLockScreenNotificationPreview(privacyPrefs.privateNotifications);

  const handleWipeCache = async () => {
    await expoEncryptedPlanCache.wipeAllClinicalData();
    await loadCacheAndDevice();
    setFeedback('All cached clinical plans removed from this device immediately.');
  };

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro eyebrow="PRIVATE BY DEFAULT" title="Offline & push privacy" />

        <WellnestCard tone={latestCached ? 'mint' : 'peach'} style={styles.bannerCard}>
          <Text style={styles.bannerTitle}>
            {latestCached
              ? 'Offline cache active · Saved plan available'
              : 'No clinician-confirmed plan cached locally'}
          </Text>
          <Text style={styles.bannerMeta}>
            {latestCached
              ? `Last synced ${new Date(latestCached.cachedAtIso).toLocaleString('en-IN')} · Auto-expires after 72h`
              : 'Confirmed plans cache automatically once loaded online.'}
          </Text>
        </WellnestCard>

        <WellnestCard tone="white">
          <Text style={styles.cardHeading}>Your saved care plan</Text>
          <Text style={styles.cardBody}>
            {latestCached
              ? `Version ${latestCached.versionNumber} · Read-only confirmed snapshot (${latestCached.facilityName ?? 'Hospital Clinic'})`
              : 'Only clinician-confirmed plans can be saved offline. Unverified drafts are never cached.'}
          </Text>
          <Text style={styles.cardSubNote}>Questions & updates sync when online.</Text>
          <WellnestButton
            label={latestCached ? 'Open cached plan' : 'Back to care plan'}
            disabled={false}
            onPress={() => {
              if (latestCached) {
                setInspectPlan(latestCached);
              } else {
                router.push('/(patient)');
              }
            }}
          />
        </WellnestCard>

        <View style={styles.lockscreenCard}>
          <Text style={styles.lockEyebrow}>LOCK-SCREEN PREVIEW</Text>
          <Text style={styles.lockClock}>09:41</Text>
          <View style={styles.notificationBubble}>
            <Text style={styles.notifHeader}>{preview.appTitle}</Text>
            <Text style={styles.notifBody}>{preview.body}</Text>
          </View>
          <Text style={styles.lockCaption}>{preview.footerNote}</Text>
        </View>

        <WellnestCard tone="white">
          <WellnestSwitchRow
            title="Private notifications"
            subtitle="Only a generic update is shown on lock screen"
            value={privacyPrefs.privateNotifications}
            onValueChange={(next) => void updatePrivacyPrefs({ privateNotifications: next })}
          />
          <WellnestSwitchRow
            title="Biometric app lock"
            subtitle={
              biometricAvailable
                ? 'Require fingerprint or Face ID when reopening Wellnest'
                : 'Biometrics not enrolled on this device'
            }
            value={privacyPrefs.biometricLockEnabled}
            onValueChange={(next) => void updatePrivacyPrefs({ biometricLockEnabled: next })}
          />
          <WellnestSwitchRow
            title="Block screenshots (Android FLAG_SECURE)"
            subtitle="Hides care screens in app switcher & blocks captures"
            value={privacyPrefs.screenCaptureBlocked}
            onValueChange={(next) => void updatePrivacyPrefs({ screenCaptureBlocked: next })}
          />
          <Text style={styles.unlockHint}>Unlock Wellnest to view full care details.</Text>
        </WellnestCard>

        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

        <WellnestButton
          label="Remove this device’s saved plan"
          variant="dangerOutline"
          onPress={() => void handleWipeCache()}
        />
      </ScrollView>

      <WellnestDialog
        visible={Boolean(inspectPlan)}
        title={`Cached Plan v${inspectPlan?.versionNumber ?? 1}`}
        subtitle={
          inspectPlan
            ? `${inspectPlan.facilityName ?? 'Clinic'} · Confirmed snapshot (Offline Safe)`
            : undefined
        }
        primaryLabel="Done"
        onPrimaryPress={() => setInspectPlan(null)}
        onRequestClose={() => setInspectPlan(null)}
      >
        {inspectPlan ? (
          <View style={styles.cachedDetailBox}>
            <Text style={styles.cachedDetailTitle}>Approved summary</Text>
            <Text style={styles.cachedDetailBody}>{inspectPlan.reasonForVisitApproved}</Text>
            {(inspectPlan.instructions ?? []).map((item, idx) => (
              <Text key={`${item.category}-${idx}`} style={styles.cachedDetailBody}>
                {`• ${item.category}: ${item.approvedText}`}
              </Text>
            ))}
            <Text style={styles.cachedEmergency}>
              {`Emergency contact: ${inspectPlan.emergencyPhone}`}
            </Text>
          </View>
        ) : null}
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
  bannerCard: {
    gap: 3,
    paddingVertical: 11,
  },
  bannerTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.navy,
  },
  bannerMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  cardHeading: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  cardBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.textBody,
  },
  cardSubNote: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  lockscreenCard: {
    backgroundColor: mobileTheme.colors.navy,
    borderRadius: mobileTheme.radii.lg,
    padding: 16,
    gap: 10,
  },
  lockEyebrow: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: mobileTheme.colors.mint,
  },
  lockClock: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 32,
    color: mobileTheme.colors.textInverse,
  },
  notificationBubble: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  notifHeader: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 12,
    color: mobileTheme.colors.mint,
  },
  notifBody: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 15,
    color: mobileTheme.colors.textInverse,
  },
  lockCaption: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 12,
    color: mobileTheme.colors.mint,
  },
  unlockHint: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.teal,
    borderTopWidth: 1,
    borderTopColor: mobileTheme.colors.border,
    paddingTop: 8,
  },
  feedbackText: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  cachedDetailBox: {
    backgroundColor: mobileTheme.colors.surfaceCard,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    padding: 12,
    gap: 6,
  },
  cachedDetailTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  cachedDetailBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: mobileTheme.colors.navy,
  },
  cachedEmergency: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 14,
    color: mobileTheme.colors.crimson,
    marginTop: 4,
  },
});
