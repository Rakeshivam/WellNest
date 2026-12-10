import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import {
  PageIntro,
  WellnestButton,
  WellnestCard,
  WellnestInput,
  WellnestSwitchRow,
} from '@/components/ui/Controls';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { mobileApi } from '@/lib/api';
import { makeIdempotencyKey } from '@/lib/idempotency';
import { useInvitePreviewQuery } from '@/lib/queries';
import { careMedia, mobileTheme } from '@/theme/tokens';

/**
 * Onboarding and dual-mode sign-in flow supporting self-service OTP accounts
 * alongside clinic discharge invite linking and granular DPDP consent toggles.
 */
export default function WelcomeOnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { code: deepLinkCode } = useLocalSearchParams<{ code?: string }>();
  const { actor, signIn } = useMobileAuth();

  const [mode, setMode] = useState<'CLINIC_INVITE' | 'PERSONAL'>(
    deepLinkCode ? 'CLINIC_INVITE' : 'CLINIC_INVITE',
  );
  const [inviteCode, setInviteCode] = useState(
    typeof deepLinkCode === 'string' ? deepLinkCode : '',
  );
  const [dobInput, setDobInput] = useState('1988-04-12');

  const [channel, setChannel] = useState<'EMAIL' | 'SMS'>('EMAIL');
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [otp, setOtp] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);

  const [storePlanConsent, setStorePlanConsent] = useState(true);
  const [shareClinicConsent, setShareClinicConsent] = useState(false);
  const [researchConsent, setResearchConsent] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const invitePreviewQuery = useInvitePreviewQuery(mode === 'CLINIC_INVITE' ? inviteCode : '');

  const requestOtpMutation = useMutation({
    mutationFn: async () => {
      const trimmedId = identifier.trim();
      const { data, error } = await mobileApi.POST('/v1/auth/otp/request', {
        body: {
          identifier: trimmedId,
          channel,
          fullName: fullName.trim() || undefined,
        },
      });
      if (error || !data) {
        const msg =
          (error as { message?: string } | undefined)?.message ??
          'Could not send verification code.';
        throw new Error(msg);
      }
      return data;
    },
    onSuccess: (data) => {
      setStatusError(null);
      setOtpRequested(true);
      setDevOtpPreview(data.devOtpPreview ?? null);
    },
    onError: (err: Error) => setStatusError(err.message),
  });

  const verifyOtpMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await mobileApi.POST('/v1/auth/otp/verify', {
        body: {
          identifier: identifier.trim(),
          otp: otp.trim(),
          fullName: fullName.trim() || undefined,
          deviceLabel: 'Wellnest Mobile App',
        },
      });
      if (error || !data) throw new Error('Invalid or expired 6-digit OTP code.');
      return data;
    },
    onSuccess: async (data) => {
      setStatusError(null);
      await signIn({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        actor: {
          id: data.actor.id,
          kind: data.actor.kind,
          fullName: data.actor.fullName,
        },
      });
    },
    onError: (err: Error) => setStatusError(err.message),
  });

  const agreeAndContinueMutation = useMutation({
    mutationFn: async () => {
      if (!actor) {
        throw new Error('Verify your phone or email above before continuing.');
      }
      if (!storePlanConsent) {
        throw new Error('Enable "Store my care plan" consent to use Wellnest.');
      }

      const consentsPayload = [
        { purpose: 'CARE_PLAN_ACCESS' as const, granted: storePlanConsent },
        { purpose: 'NOTIFICATIONS' as const, granted: shareClinicConsent },
        { purpose: 'PSEUDONYMOUS_ANALYTICS' as const, granted: researchConsent },
      ];

      if (mode === 'CLINIC_INVITE' && inviteCode.trim().length >= 6 && invitePreviewQuery.data?.valid) {
        const { data, error } = await mobileApi.POST('/v1/invitations/accept', {
          headers: { 'Idempotency-Key': makeIdempotencyKey() },
          body: {
            inviteCode: inviteCode.trim().toUpperCase(),
            verificationMethod: 'DOB',
            verificationValue: dobInput.trim(),
            consents: consentsPayload,
          },
        });
        if (error || !data) {
          throw new Error(
            (error as { message?: string } | undefined)?.message ??
              'Could not verify clinic invitation. Check invite code and date of birth.',
          );
        }
        return;
      }

      await Promise.all(
        consentsPayload.map((item) =>
          mobileApi.POST('/v1/me/consents', {
            body: item,
          }),
        ),
      );
    },
    onSuccess: () => {
      setStatusError(null);
      router.replace('/(patient)');
    },
    onError: (err: Error) => setStatusError(err.message),
  });

  return (
    <View style={styles.screen}>
      <WellnestHeader />

      <ScrollView
        contentContainerStyle={[styles.scrollBody, { paddingBottom: Math.max(insets.bottom, 16) + 96 }]}
        showsVerticalScrollIndicator={false}
      >
        <PageIntro eyebrow="01 / YOUR RECOVERY STARTS HERE" title="Care that stays with you" />

        <Image
          source={careMedia.familyRecovery}
          style={styles.heroPhoto}
          resizeMode="cover"
          accessibilityLabel="Family members smiling while reviewing their home care plan"
        />

        <View style={styles.modeRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setMode('CLINIC_INVITE')}
            style={[styles.modePill, mode === 'CLINIC_INVITE' && styles.modePillActive]}
          >
            <Text style={[styles.modePillText, mode === 'CLINIC_INVITE' && styles.modePillTextActive]}>
              Hospital Invite / QR
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setMode('PERSONAL')}
            style={[styles.modePill, mode === 'PERSONAL' && styles.modePillActive]}
          >
            <Text style={[styles.modePillText, mode === 'PERSONAL' && styles.modePillTextActive]}>
              Personal Wellness Only
            </Text>
          </Pressable>
        </View>

        {mode === 'CLINIC_INVITE' ? (
          <View style={styles.gapCompact}>
            <WellnestCard tone="mint" style={styles.compactCard}>
              <Text style={styles.verifiedTitle}>
                {invitePreviewQuery.data?.valid
                  ? 'Clinic QR / link verified'
                  : 'Enter clinic invitation code'}
              </Text>
              <Text style={styles.verifiedMeta}>
                {invitePreviewQuery.data
                  ? `${invitePreviewQuery.data.facilityName} · Invitation ${inviteCode.toUpperCase()}`
                  : `Ask your nurse or check your discharge summary · e.g. WN-PILOT-1001`}
              </Text>
              <WellnestInput
                value={inviteCode}
                onChangeText={setInviteCode}
                autoCapitalize="characters"
                placeholder="WN-2486 or WN-PILOT-1001"
                accessibilityLabel="Clinic invitation code"
              />
            </WellnestCard>

            {actor ? (
              <WellnestCard tone="mint" style={styles.compactCard}>
                <Text style={styles.patientName}>{actor.fullName}</Text>
                <Text style={styles.verifiedMeta}>
                  {invitePreviewQuery.data
                    ? `${invitePreviewQuery.data.facilityName} · ${invitePreviewQuery.data.pathway}`
                    : 'Signed in · Ready to verify DOB'}
                </Text>
                <Text style={styles.fieldLabel}>Confirm Date of Birth (YYYY-MM-DD)</Text>
                <WellnestInput
                  value={dobInput}
                  onChangeText={setDobInput}
                  placeholder="1988-04-12"
                  accessibilityLabel="Date of birth for clinic verification"
                />
              </WellnestCard>
            ) : null}
          </View>
        ) : null}

        {!actor ? (
          <WellnestCard tone="white">
            <Text style={styles.cardHeading}>Sign in or create account</Text>
            <View style={styles.channelRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setChannel('EMAIL')}
                style={[styles.channelChip, channel === 'EMAIL' && styles.channelChipActive]}
              >
                <Text
                  style={[styles.channelText, channel === 'EMAIL' && styles.channelTextActive]}
                >
                  Email OTP
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setChannel('SMS')}
                style={[styles.channelChip, channel === 'SMS' && styles.channelChipActive]}
              >
                <Text style={[styles.channelText, channel === 'SMS' && styles.channelTextActive]}>
                  Phone SMS OTP
                </Text>
              </Pressable>
            </View>

            <WellnestInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Full name (optional if returning)"
              accessibilityLabel="Full name"
            />
            <WellnestInput
              value={identifier}
              onChangeText={setIdentifier}
              autoCapitalize="none"
              keyboardType={channel === 'EMAIL' ? 'email-address' : 'phone-pad'}
              placeholder={channel === 'EMAIL' ? 'asha.sharma@wellnest.local' : '+91 98XXXXXXXX'}
              accessibilityLabel={channel === 'EMAIL' ? 'Email address' : 'Phone number'}
            />

            {!otpRequested ? (
              <WellnestButton
                label={requestOtpMutation.isPending ? 'Sending code...' : 'Send 6-digit OTP'}
                disabled={identifier.trim().length < 5 || requestOtpMutation.isPending}
                onPress={() => requestOtpMutation.mutate()}
              />
            ) : (
              <View style={styles.gapCompact}>
                {devOtpPreview ? (
                  <View style={styles.devPreviewBox}>
                    <Text style={styles.devPreviewText}>
                      {`Local verification code: ${devOtpPreview}`}
                    </Text>
                  </View>
                ) : null}
                <WellnestInput
                  value={otp}
                  onChangeText={setOtp}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  accessibilityLabel="6-digit OTP verification code"
                />
                <View style={styles.otpBtnRow}>
                  <View style={styles.flexOne}>
                    <WellnestButton
                      label={verifyOtpMutation.isPending ? 'Verifying...' : 'Verify & sign in'}
                      disabled={otp.trim().length !== 6 || verifyOtpMutation.isPending}
                      onPress={() => verifyOtpMutation.mutate()}
                    />
                  </View>
                  <WellnestButton
                    label="Resend"
                    variant="outlined"
                    onPress={() => requestOtpMutation.mutate()}
                  />
                </View>
              </View>
            )}
          </WellnestCard>
        ) : null}

        <View style={styles.copySection}>
          <Text style={styles.copyStrong}>A shared plan, with you in control.</Text>
          <Text style={styles.copyBody}>Keep instructions together and share them with family.</Text>
          <Text style={styles.copyAlert}>Not emergency care or medical advice.</Text>
        </View>

        <WellnestCard tone="white">
          <Text style={styles.cardHeading}>Choose what you share</Text>
          <WellnestSwitchRow
            title="Store my care plan"
            subtitle="Required to use Wellnest"
            value={storePlanConsent}
            onValueChange={setStorePlanConsent}
          />
          <WellnestSwitchRow
            title="Share updates with my clinic"
            subtitle="Optional · change anytime"
            value={shareClinicConsent}
            onValueChange={setShareClinicConsent}
          />
          <WellnestSwitchRow
            title="De-identified research"
            subtitle="Optional · off by default"
            value={researchConsent}
            onValueChange={setResearchConsent}
          />
        </WellnestCard>

        <Pressable accessibilityRole="button" onPress={() => setNoticeOpen(true)}>
          <Text style={styles.noticeLink}>Withdraw consent anytime in Privacy. Read notice</Text>
        </Pressable>

        {statusError ? <Text style={styles.errorBanner}>{statusError}</Text> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <WellnestButton
          label={agreeAndContinueMutation.isPending ? 'Saving...' : 'Agree & continue'}
          disabled={!actor || !storePlanConsent || agreeAndContinueMutation.isPending}
          onPress={() => agreeAndContinueMutation.mutate()}
        />
        {actor ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/(patient)')}
            style={styles.skipLink}
          >
            <Text style={styles.skipLinkText}>Continue directly to dashboard ›</Text>
          </Pressable>
        ) : null}
      </View>

      <WellnestDialog
        visible={noticeOpen}
        title="DPDP Privacy & Consent Notice"
        subtitle="You control how your care instructions and personal health tracker data are stored."
        primaryLabel="Done"
        onPrimaryPress={() => setNoticeOpen(false)}
        onRequestClose={() => setNoticeOpen(false)}
      >
        <Text style={styles.noticeModalText}>
          • Confirmed hospital plans can be saved locally inside your phone’s hardware keystore for offline viewing.{"\n"}
          • Family caregivers see only the permission scopes you explicitly turn on, and revoking access takes effect immediately.{"\n"}
          • Notifications on your lock screen hide diagnosis and medicine names by default.
        </Text>
      </WellnestDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: mobileTheme.colors.canvas,
  },
  scrollBody: {
    paddingHorizontal: mobileTheme.spacing.screenHorizontal,
    paddingTop: 6,
    gap: 12,
  },
  heroPhoto: {
    width: '100%',
    height: 112,
    borderRadius: mobileTheme.radii.md,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modePill: {
    flex: 1,
    minHeight: 44,
    borderRadius: mobileTheme.radii.pill,
    borderWidth: 1,
    borderColor: mobileTheme.colors.borderStrong,
    backgroundColor: mobileTheme.colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  modePillActive: {
    backgroundColor: mobileTheme.colors.navy,
    borderColor: mobileTheme.colors.navy,
  },
  modePillText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.navy,
  },
  modePillTextActive: {
    color: mobileTheme.colors.textInverse,
  },
  gapCompact: {
    gap: 8,
  },
  compactCard: {
    gap: 6,
    paddingVertical: 11,
  },
  verifiedTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 16,
    color: mobileTheme.colors.teal,
  },
  verifiedMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  patientName: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  fieldLabel: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 12,
    color: mobileTheme.colors.textBody,
    marginTop: 4,
  },
  cardHeading: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 17,
    color: mobileTheme.colors.navy,
  },
  channelRow: {
    flexDirection: 'row',
    gap: 8,
  },
  channelChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    backgroundColor: mobileTheme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelChipActive: {
    backgroundColor: mobileTheme.colors.mint,
    borderColor: mobileTheme.colors.teal,
  },
  channelText: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  channelTextActive: {
    color: mobileTheme.colors.teal,
    fontFamily: mobileTheme.fonts.bodySemiBold,
  },
  devPreviewBox: {
    backgroundColor: mobileTheme.colors.mint,
    borderRadius: 10,
    padding: 10,
  },
  devPreviewText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  otpBtnRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  flexOne: {
    flex: 1,
  },
  copySection: {
    gap: 3,
    paddingVertical: 2,
  },
  copyStrong: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 16,
    color: mobileTheme.colors.textBody,
  },
  copyBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 15,
    lineHeight: 22,
    color: mobileTheme.colors.textBody,
  },
  copyAlert: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 15,
    color: mobileTheme.colors.crimson,
  },
  noticeLink: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
    textDecorationLine: 'underline',
  },
  errorBanner: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.crimson,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: mobileTheme.colors.canvas,
    borderTopWidth: 1,
    borderTopColor: mobileTheme.colors.border,
    paddingHorizontal: mobileTheme.spacing.screenHorizontal,
    paddingTop: 10,
    gap: 6,
  },
  skipLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  skipLinkText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  noticeModalText: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 21,
    color: mobileTheme.colors.textBody,
  },
});
