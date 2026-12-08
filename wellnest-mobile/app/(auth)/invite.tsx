import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { wellnestAccessibility, wellnestColors, wellnestSpacing } from '@wellnest/design-tokens';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import { mobileApi } from '@/lib/api';

export default function AuthAndInviteScreen() {
  const router = useRouter();
  const { signIn } = useMobileAuth();

  const [channel, setChannel] = useState<'EMAIL' | 'SMS'>('EMAIL');
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleRequestOtp() {
    setErrorMsg(null);
    setBusy(true);
    try {
      const { data, error } = await mobileApi.POST('/v1/auth/otp/request', {
        body: { identifier, channel, fullName: fullName.trim() || undefined },
      });
      if (error || !data) {
        setErrorMsg('Could not send OTP.');
        return;
      }
      setOtpSent(true);
      setDevOtp(data.devOtpPreview ?? null);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp() {
    setErrorMsg(null);
    setBusy(true);
    try {
      const { data, error } = await mobileApi.POST('/v1/auth/otp/verify', {
        body: {
          identifier,
          otp,
          fullName: fullName.trim() || undefined,
          deviceLabel: 'Wellnest Android App',
        },
      });
      if (error || !data) {
        setErrorMsg('Invalid or expired OTP.');
        return;
      }
      await signIn({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        actor: data.actor,
      });
      router.replace('/(patient)');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>WELLNEST DUAL-MODE</Text>
      <Text style={styles.heading}>Sign Up or Sign In</Text>
      <Text style={styles.body}>
        Save your own care routine &amp; medicine reminders, or link your clinic discharge plan.
      </Text>

      {errorMsg && <Text style={styles.error}>{errorMsg}</Text>}

      {!otpSent ? (
        <View style={styles.card}>
          <View style={styles.row}>
            {(['EMAIL', 'SMS'] as const).map((c) => (
              <Pressable
                key={c}
                onPress={() => setChannel(c)}
                style={[styles.chip, channel === c && styles.chipActive]}
              >
                <Text style={[styles.chipText, channel === c && styles.chipTextActive]}>
                  {c === 'EMAIL' ? 'Email OTP' : 'Phone OTP'}
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            placeholder="Full Name (for new account)"
            value={fullName}
            onChangeText={setFullName}
            style={styles.input}
          />
          <TextInput
            placeholder={channel === 'EMAIL' ? 'you@example.com' : '+919876543210'}
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            keyboardType={channel === 'EMAIL' ? 'email-address' : 'phone-pad'}
            style={styles.input}
          />
          <Pressable style={styles.primaryBtn} onPress={() => void handleRequestOtp()} disabled={busy}>
            <Text style={styles.primaryBtnText}>{busy ? 'Sending...' : 'Send 6-Digit OTP'}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.card}>
          {devOtp && <Text style={styles.devOtp}>Dev OTP Preview: {devOtp}</Text>}
          <TextInput
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChangeText={setOtp}
            keyboardType="number-pad"
            maxLength={6}
            style={styles.input}
          />
          <Pressable style={styles.primaryBtn} onPress={() => void handleVerifyOtp()} disabled={busy}>
            <Text style={styles.primaryBtnText}>{busy ? 'Verifying...' : 'Verify & Open App'}</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: wellnestSpacing.lg,
    justifyContent: 'center',
    gap: wellnestSpacing.md,
    backgroundColor: wellnestColors.surface.canvas,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: wellnestColors.brand.accent,
    letterSpacing: 1.2,
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: wellnestColors.text.primary,
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    color: wellnestColors.text.secondary,
  },
  error: {
    color: wellnestColors.emergency.text,
    backgroundColor: wellnestColors.emergency.background,
    padding: wellnestSpacing.sm,
    borderRadius: 8,
    fontSize: 14,
  },
  card: {
    backgroundColor: wellnestColors.surface.card,
    padding: wellnestSpacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: wellnestColors.border.subtle,
    gap: wellnestSpacing.md,
  },
  row: { flexDirection: 'row', gap: wellnestSpacing.sm },
  chip: {
    flex: 1,
    minHeight: wellnestAccessibility.minTouchTargetPx,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: wellnestColors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: wellnestColors.brand.primaryMuted,
    borderColor: wellnestColors.brand.primary,
  },
  chipText: { fontSize: 14, fontWeight: '600', color: wellnestColors.text.secondary },
  chipTextActive: { color: wellnestColors.brand.primary },
  input: {
    minHeight: wellnestAccessibility.minTouchTargetPx,
    borderWidth: 1,
    borderColor: wellnestColors.border.default,
    borderRadius: 8,
    paddingHorizontal: wellnestSpacing.md,
    fontSize: 16,
    color: wellnestColors.text.primary,
  },
  primaryBtn: {
    minHeight: wellnestAccessibility.minTouchTargetPx,
    borderRadius: 8,
    backgroundColor: wellnestColors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: wellnestColors.text.inverse,
    fontSize: 16,
    fontWeight: '700',
  },
  devOtp: {
    backgroundColor: '#EEF2FF',
    color: '#3730A3',
    padding: wellnestSpacing.sm,
    borderRadius: 8,
    fontSize: 14,
    fontWeight: '700',
  },
});
