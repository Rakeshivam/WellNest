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
import { getLocaleTag, useMobileI18n } from '@/lib/i18n';
import { buildPrivateLockScreenNotificationPreview } from '@/services/notifications/privacyPushHandler';
import { getBiometricCapability } from '@/services/security/deviceSecurity';
import { type CachedCarePlanSnapshot } from '@/services/storage/encryptedPlanCache';
import { expoEncryptedPlanCache } from '@/services/storage/expoStores';
import { mobileTheme } from '@/theme/tokens';

/**
 * Offline encrypted plan cache inspector, zero-PHI lock-screen preview,
 * biometric unlock toggle, screenshot privacy switch, and one-tap device wipe.
 */
export default function OfflineAndPushPrivacyScreen() {
  const router = useRouter();
  const { privacyPrefs, updatePrivacyPrefs } = useMobileAuth();
  const { lang, copy } = useMobileI18n();
  const localeTag = getLocaleTag(lang);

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
    setFeedback(copy.secondary.wipedFeedback);
  };

  return (
    <View style={styles.screen}>
      <WellnestHeader showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro eyebrow={copy.secondary.privacyEyebrow} title={copy.secondary.privacyTitle} />

        <WellnestCard tone={latestCached ? 'mint' : 'peach'} style={styles.bannerCard}>
          <Text style={styles.bannerTitle}>
            {latestCached ? copy.secondary.privacyCachedActive : copy.secondary.privacyNoCache}
          </Text>
          <Text style={styles.bannerMeta}>
            {latestCached
              ? `${copy.home.lastUpdatedPrefix}: ${new Date(latestCached.cachedAtIso).toLocaleString(localeTag)}`
              : copy.secondary.privacyNoCacheSub}
          </Text>
        </WellnestCard>

        <WellnestCard tone="white">
          <Text style={styles.cardHeading}>{copy.secondary.savedPlanHeading}</Text>
          <Text style={styles.cardBody}>
            {latestCached
              ? `v${latestCached.versionNumber} · ${latestCached.facilityName ?? copy.common.clinicDefault}`
              : copy.secondary.savedPlanNoneBody}
          </Text>
          <WellnestButton
            label={latestCached ? copy.secondary.openCachedPlan : copy.secondary.backToHome}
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
          <Text style={styles.lockEyebrow}>
            {lang === 'hi' ? 'लॉक स्क्रीन पूर्वावलोकन' : 'LOCK-SCREEN PREVIEW'}
          </Text>
          <Text style={styles.lockClock}>09:41</Text>
          <View style={styles.notificationBubble}>
            <Text style={styles.notifHeader}>{preview.appTitle}</Text>
            <Text style={styles.notifBody}>{preview.body}</Text>
          </View>
          <Text style={styles.lockCaption}>{preview.footerNote}</Text>
        </View>

        <WellnestCard tone="white">
          <WellnestSwitchRow
            title={copy.secondary.careRemindersTitle}
            subtitle={copy.secondary.careRemindersSub}
            value={privacyPrefs.privateNotifications}
            onValueChange={(next) => void updatePrivacyPrefs({ privateNotifications: next })}
          />
          <WellnestSwitchRow
            title={lang === 'hi' ? 'फिंगरप्रिंट या फेस लॉक' : 'Fingerprint / Face lock'}
            subtitle={
              biometricAvailable
                ? lang === 'hi'
                  ? 'ऐप खोलते समय फ़ोन लॉक जाँच आवश्यक रखें'
                  : 'Require device unlock when reopening Wellnest'
                : lang === 'hi'
                  ? 'इस फ़ोन पर बायोमेट्रिक लॉक चालू नहीं है'
                  : 'Device lock is not set up on this phone'
            }
            value={privacyPrefs.biometricLockEnabled}
            onValueChange={(next) => void updatePrivacyPrefs({ biometricLockEnabled: next })}
          />
          <WellnestSwitchRow
            title={lang === 'hi' ? 'स्क्रीनशॉट सुरक्षा' : 'Block screenshots'}
            subtitle={
              lang === 'hi'
                ? 'स्वास्थ्य जानकारी के स्क्रीनशॉट रोकने की सुरक्षा'
                : 'Hides care screens in app switcher and blocks captures'
            }
            value={privacyPrefs.screenCaptureBlocked}
            onValueChange={(next) => void updatePrivacyPrefs({ screenCaptureBlocked: next })}
          />
        </WellnestCard>

        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

        <WellnestButton
          label={copy.secondary.wipeCacheBtn}
          variant="dangerOutline"
          onPress={() => void handleWipeCache()}
        />
      </ScrollView>

      <WellnestDialog
        visible={Boolean(inspectPlan)}
        title={`${copy.secondary.savedPlanHeading} v${inspectPlan?.versionNumber ?? 1}`}
        subtitle={inspectPlan ? (inspectPlan.facilityName ?? copy.common.clinicDefault) : undefined}
        primaryLabel={copy.common.done}
        onPrimaryPress={() => setInspectPlan(null)}
        onRequestClose={() => setInspectPlan(null)}
      >
        {inspectPlan ? (
          <View style={styles.cachedDetailBox}>
            <Text style={styles.cachedDetailBody}>{inspectPlan.reasonForVisitApproved}</Text>
            {(inspectPlan.instructions ?? []).map((item, idx) => (
              <Text key={`${item.category}-${idx}`} style={styles.cachedDetailBody}>
                {`• ${item.approvedText}`}
              </Text>
            ))}
            <Text style={styles.cachedEmergency}>
              {`${copy.common.urgentHelpCompact}: ${inspectPlan.emergencyPhone}`}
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
