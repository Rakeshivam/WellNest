import { Lock } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import { useMobileI18n } from '@/lib/i18n';
import { mobileTheme } from '@/theme/tokens';
import { WellnestBrandMark } from './BrandMark';
import { WellnestButton, WellnestCard } from './Controls';

/**
 * Hardware biometric lock gate displayed when the user enabled device lock
 * and resumed the app from background.
 */
export function BiometricLockOverlay() {
  const { actor, isLocked, unlockWithBiometrics, signOut } = useMobileAuth();
  const { lang, copy } = useMobileI18n();
  const [errorText, setErrorText] = useState<string | null>(null);

  if (!isLocked || !actor) return null;

  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <WellnestCard tone="white" style={styles.card}>
        <View style={styles.brandRow}>
          <WellnestBrandMark />
          <View style={styles.lockPill}>
            <Lock size={14} color={mobileTheme.colors.teal} strokeWidth={2.2} />
            <Text style={styles.lockPillText}>
              {lang === 'hi' ? 'गोपनीयता लॉक' : 'LOCKED FOR PRIVACY'}
            </Text>
          </View>
        </View>

        <Text style={styles.heading}>
          {lang === 'hi' ? 'वेलनेस्ट अनलॉक करें' : 'Unlock Wellnest'}
        </Text>
        <Text style={styles.body}>
          {lang === 'hi'
            ? `${actor.fullName} की जानकारी देखने के लिए फ़ोन का पासकोड या फिंगरप्रिंट लगाएँ।`
            : `Verify your device passcode or biometrics to view health records for ${actor.fullName}.`}
        </Text>

        {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

        <WellnestButton
          label={lang === 'hi' ? 'फ़ोन लॉक से खोलें' : 'Unlock with Biometrics'}
          onPress={() => {
            setErrorText(null);
            void unlockWithBiometrics().then((ok) => {
              if (!ok) {
                setErrorText(
                  lang === 'hi'
                    ? 'फ़ोन लॉक जाँच पूरी नहीं हो सकी। कृपया फिर प्रयास करें।'
                    : 'Biometric check did not complete. Please try again.',
                );
              }
            });
          }}
        />
        <WellnestButton
          label={copy.secondary.signOutBtn}
          variant="dangerOutline"
          onPress={() => void signOut()}
        />
      </WellnestCard>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    backgroundColor: mobileTheme.colors.canvas,
    justifyContent: 'center',
    padding: 22,
  },
  card: {
    padding: 22,
    gap: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: mobileTheme.colors.mint,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  lockPillText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 0.7,
    color: mobileTheme.colors.teal,
  },
  heading: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 24,
    color: mobileTheme.colors.navy,
  },
  body: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 15,
    lineHeight: 22,
    color: mobileTheme.colors.textBody,
  },
  errorText: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.crimson,
  },
});
