import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isValidSmsPhone } from '@wellnest/validation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Building2, Pill } from 'lucide-react-native';
import { useEffect, useState } from 'react';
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
import { useMobileI18n } from '@/lib/i18n';
import { makeIdempotencyKey } from '@/lib/idempotency';
import { useInvitePreviewQuery } from '@/lib/queries';
import { careMedia, mobileTheme } from '@/theme/tokens';

type OnboardingStep = 1 | 2 | 3;

function buildIsoDob(day: string, month: string, year: string): string | null {
  const d = Number(day.trim());
  const m = Number(month.trim());
  const y = Number(year.trim());
  if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y)) return null;
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${String(y)}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Guided 3-step onboarding & sign-in wizard supporting Hospital Invite linking
 * and Personal Wellness accounts in pure English or pure Hindi with clear validation.
 */
export default function WelcomeOnboardingScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { code: deepLinkCode } = useLocalSearchParams<{ code?: string }>();
  const { actor, signIn } = useMobileAuth();
  const { copy } = useMobileI18n();

  const [step, setStep] = useState<OnboardingStep>(1);
  const [mode, setMode] = useState<'CLINIC_INVITE' | 'PERSONAL'>(
    deepLinkCode ? 'CLINIC_INVITE' : 'CLINIC_INVITE',
  );
  const [inviteCode, setInviteCode] = useState(
    typeof deepLinkCode === 'string' ? deepLinkCode : '',
  );

  const [dobDay, setDobDay] = useState('');
  const [dobMonth, setDobMonth] = useState('');
  const [dobYear, setDobYear] = useState('');

  const [channel, setChannel] = useState<'SMS' | 'EMAIL'>('SMS');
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

  useEffect(() => {
    if (actor && step === 2) {
      setStep(3);
    }
  }, [actor, step]);

  const formattedIdentifier = (): string => {
    const clean = identifier.trim();
    if (channel === 'EMAIL') return clean.toLowerCase();
    const digits = clean.replace(/[\s()-]/g, '');
    if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
    return digits;
  };

  const requestOtpMutation = useMutation({
    mutationFn: async () => {
      const normalized = formattedIdentifier();
      if (channel === 'SMS' && !isValidSmsPhone(normalized)) {
        throw new Error(copy.onboarding.invalidPhoneError);
      }
      if (channel === 'EMAIL' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
        throw new Error(copy.onboarding.invalidEmailError);
      }

      const { data, error } = await mobileApi.POST('/v1/auth/otp/request', {
        body: {
          identifier: normalized,
          channel,
          fullName: fullName.trim() || undefined,
        },
      });
      if (error || !data) {
        const msg =
          (error as { message?: string } | undefined)?.message ??
          copy.onboarding.invalidPhoneError;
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
      if (otp.trim().length !== 6) {
        throw new Error(copy.onboarding.invalidOtpError);
      }
      const normalized = formattedIdentifier();
      const { data, error } = await mobileApi.POST('/v1/auth/otp/verify', {
        body: {
          identifier: normalized,
          otp: otp.trim(),
          fullName: fullName.trim() || undefined,
          deviceLabel: 'Wellnest Mobile App',
        },
      });
      if (error || !data) throw new Error(copy.onboarding.invalidOtpError);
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
      setStep(3);
    },
    onError: (err: Error) => setStatusError(err.message),
  });

  const agreeAndContinueMutation = useMutation({
    mutationFn: async () => {
      if (!actor) {
        throw new Error(copy.onboarding.verifyAccountTitle);
      }
      if (!storePlanConsent) {
        throw new Error(copy.onboarding.storePlanSub);
      }

      const consentsPayload = [
        { purpose: 'CARE_PLAN_ACCESS' as const, granted: storePlanConsent },
        { purpose: 'NOTIFICATIONS' as const, granted: shareClinicConsent },
        { purpose: 'PSEUDONYMOUS_ANALYTICS' as const, granted: researchConsent },
      ];

      if (mode === 'CLINIC_INVITE' && inviteCode.trim().length >= 6) {
        const dobIso = buildIsoDob(dobDay, dobMonth, dobYear);
        if (!dobIso) {
          throw new Error(copy.onboarding.invalidDobError);
        }
        const { data, error } = await mobileApi.POST('/v1/invitations/accept', {
          headers: { 'Idempotency-Key': makeIdempotencyKey() },
          body: {
            inviteCode: inviteCode.trim().toUpperCase(),
            verificationMethod: 'DOB',
            verificationValue: dobIso,
            consents: consentsPayload,
          },
        });
        if (error || !data) {
          throw new Error(
            (error as { message?: string } | undefined)?.message ??
              copy.onboarding.hospitalCodeNotFound,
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
    onSuccess: async () => {
      setStatusError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['mobile-my-episodes'] }),
        queryClient.invalidateQueries({ queryKey: ['mobile-shared-episodes'] }),
        queryClient.invalidateQueries({ queryKey: ['mobile-personal-routines'] }),
        queryClient.invalidateQueries({ queryKey: ['mobile-episode-care-plan'] }),
      ]);
      router.replace('/(patient)');
    },
    onError: (err: Error) => setStatusError(err.message),
  });

  const canProceedFromStep1 =
    mode === 'PERSONAL' ||
    (inviteCode.trim().length >= 6 && Boolean(invitePreviewQuery.data?.valid));

  return (
    <View style={styles.screen}>
      <WellnestHeader
        showBack={step > 1 || Boolean(actor)}
        onBackPress={() => {
          setStatusError(null);
          if (step === 1) {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(patient)');
            }
            return;
          }
          setStep((prev) => (prev === 3 && actor ? 1 : prev > 1 ? ((prev - 1) as OnboardingStep) : 1));
        }}
      />

      <ScrollView
        contentContainerStyle={[styles.scrollBody, { paddingBottom: Math.max(insets.bottom, 20) + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <PageIntro
          eyebrow={`${copy.onboarding.stepOfTotal} 0${step} / 03`}
          title={copy.onboarding.heroTitle}
          subtitle={copy.onboarding.heroSubtitle}
        />

        {step === 1 ? (
          <View style={styles.gapCompact}>
            <Image
              source={careMedia.familyRecovery}
              style={styles.heroPhoto}
              resizeMode="cover"
              accessibilityLabel={copy.onboarding.heroTitle}
            />

            <Text style={styles.sectionLabel}>{copy.onboarding.chooseCareTypeTitle}</Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMode('CLINIC_INVITE');
                setStatusError(null);
              }}
              style={[styles.choiceCard, mode === 'CLINIC_INVITE' && styles.choiceCardActive]}
            >
              <View style={[styles.choiceIcon, mode === 'CLINIC_INVITE' && styles.choiceIconActive]}>
                <Building2
                  size={20}
                  color={mode === 'CLINIC_INVITE' ? mobileTheme.colors.textInverse : mobileTheme.colors.teal}
                />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.choiceTitle}>{copy.onboarding.hospitalOptionTitle}</Text>
                <Text style={styles.choiceSub}>{copy.onboarding.hospitalOptionSub}</Text>
              </View>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMode('PERSONAL');
                setStatusError(null);
              }}
              style={[styles.choiceCard, mode === 'PERSONAL' && styles.choiceCardActive]}
            >
              <View style={[styles.choiceIcon, mode === 'PERSONAL' && styles.choiceIconActive]}>
                <Pill
                  size={20}
                  color={mode === 'PERSONAL' ? mobileTheme.colors.textInverse : mobileTheme.colors.teal}
                />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.choiceTitle}>{copy.onboarding.personalOptionTitle}</Text>
                <Text style={styles.choiceSub}>{copy.onboarding.personalOptionSub}</Text>
              </View>
            </Pressable>

            {mode === 'CLINIC_INVITE' ? (
              <WellnestCard tone={invitePreviewQuery.data?.valid ? 'mint' : 'white'} style={styles.compactCard}>
                <Text style={styles.verifiedTitle}>
                  {invitePreviewQuery.data?.valid
                    ? copy.onboarding.hospitalCodeVerified
                    : copy.onboarding.hospitalCodeTitle}
                </Text>
                <Text style={styles.verifiedMeta}>
                  {invitePreviewQuery.data?.valid
                    ? `${invitePreviewQuery.data.facilityName} · ${invitePreviewQuery.data.pathway}`
                    : copy.onboarding.hospitalCodeHint}
                </Text>
                <WellnestInput
                  value={inviteCode}
                  onChangeText={(txt) => {
                    setInviteCode(txt.toUpperCase());
                    setStatusError(null);
                  }}
                  autoCapitalize="characters"
                  placeholder={copy.onboarding.hospitalCodePlaceholder}
                  accessibilityLabel={copy.onboarding.hospitalCodeTitle}
                />
                {inviteCode.trim().length >= 6 && invitePreviewQuery.isError ? (
                  <Text style={styles.errorBanner}>{copy.onboarding.hospitalCodeNotFound}</Text>
                ) : null}
              </WellnestCard>
            ) : null}

            <WellnestButton
              label={copy.onboarding.nextBtn}
              disabled={!canProceedFromStep1}
              onPress={() => {
                setStatusError(null);
                setStep(actor ? 3 : 2);
              }}
            />

            {actor ? (
              <WellnestButton
                label={copy.onboarding.backBtn}
                variant="outlined"
                onPress={() => {
                  if (router.canGoBack()) {
                    router.back();
                  } else {
                    router.replace('/(patient)');
                  }
                }}
              />
            ) : null}
          </View>
        ) : null}

        {step === 2 ? (
          <WellnestCard tone="white">
            <Text style={styles.cardHeading}>{copy.onboarding.verifyAccountTitle}</Text>

            <View style={styles.channelRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setChannel('SMS');
                  setIdentifier('');
                  setOtpRequested(false);
                  setStatusError(null);
                }}
                style={[styles.channelChip, channel === 'SMS' && styles.channelChipActive]}
              >
                <Text style={[styles.channelText, channel === 'SMS' && styles.channelTextActive]}>
                  {copy.onboarding.phoneTab}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setChannel('EMAIL');
                  setIdentifier('');
                  setOtpRequested(false);
                  setStatusError(null);
                }}
                style={[styles.channelChip, channel === 'EMAIL' && styles.channelChipActive]}
              >
                <Text style={[styles.channelText, channel === 'EMAIL' && styles.channelTextActive]}>
                  {copy.onboarding.emailTab}
                </Text>
              </Pressable>
            </View>

            <WellnestInput
              value={fullName}
              onChangeText={setFullName}
              placeholder={copy.onboarding.namePlaceholder}
              accessibilityLabel={copy.onboarding.namePlaceholder}
            />

            {channel === 'SMS' ? (
              <View style={styles.gapCompact}>
                <Text style={styles.fieldLabel}>{copy.onboarding.phoneLabel}</Text>
                <View style={styles.phoneRow}>
                  <View style={styles.prefixBadge}>
                    <Text style={styles.prefixText}>+91</Text>
                  </View>
                  <WellnestInput
                    value={identifier}
                    onChangeText={(txt) => {
                      setIdentifier(txt);
                      setStatusError(null);
                    }}
                    keyboardType="phone-pad"
                    maxLength={14}
                    placeholder="9876543210"
                    accessibilityLabel={copy.onboarding.phoneLabel}
                    style={styles.flexOne}
                  />
                </View>
                <Text style={styles.verifiedMeta}>{copy.onboarding.phoneHint}</Text>
              </View>
            ) : (
              <WellnestInput
                value={identifier}
                onChangeText={(txt) => {
                  setIdentifier(txt);
                  setStatusError(null);
                }}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder={copy.onboarding.emailPlaceholder}
                accessibilityLabel={copy.onboarding.emailTab}
              />
            )}

            {!otpRequested ? (
              <WellnestButton
                label={requestOtpMutation.isPending ? copy.common.sending : copy.onboarding.sendOtpBtn}
                disabled={identifier.trim().length < 5 || requestOtpMutation.isPending}
                onPress={() => requestOtpMutation.mutate()}
              />
            ) : (
              <View style={styles.gapCompact}>
                {devOtpPreview ? (
                  <View style={styles.devPreviewBox}>
                    <Text style={styles.devPreviewText}>
                      {`${copy.onboarding.otpSentNotePrefix} ${devOtpPreview}`}
                    </Text>
                  </View>
                ) : null}
                <WellnestInput
                  value={otp}
                  onChangeText={setOtp}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder={copy.onboarding.otpPlaceholder}
                  accessibilityLabel={copy.onboarding.otpPlaceholder}
                />
                <View style={styles.otpBtnRow}>
                  <View style={styles.flexOne}>
                    <WellnestButton
                      label={verifyOtpMutation.isPending ? copy.common.sending : copy.onboarding.verifyOtpBtn}
                      disabled={otp.trim().length !== 6 || verifyOtpMutation.isPending}
                      onPress={() => verifyOtpMutation.mutate()}
                    />
                  </View>
                  <WellnestButton
                    label={copy.onboarding.resendOtpBtn}
                    variant="outlined"
                    onPress={() => requestOtpMutation.mutate()}
                  />
                </View>
              </View>
            )}

            {statusError ? <Text style={styles.errorBanner}>{statusError}</Text> : null}
          </WellnestCard>
        ) : null}

        {step === 3 ? (
          <View style={styles.gapCompact}>
            {mode === 'CLINIC_INVITE' && inviteCode.trim().length >= 6 ? (
              <WellnestCard tone="mint" style={styles.compactCard}>
                <Text style={styles.patientName}>{actor?.fullName}</Text>
                <Text style={styles.verifiedMeta}>
                  {invitePreviewQuery.data
                    ? `${invitePreviewQuery.data.facilityName} · ${inviteCode.trim().toUpperCase()}`
                    : inviteCode.trim().toUpperCase()}
                </Text>
                <Text style={styles.cardHeading}>{copy.onboarding.dobTitle}</Text>
                <Text style={styles.verifiedMeta}>{copy.onboarding.dobHint}</Text>
                <View style={styles.dobRow}>
                  <WellnestInput
                    value={dobDay}
                    onChangeText={setDobDay}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder={copy.onboarding.dobDayPlaceholder}
                    accessibilityLabel={copy.onboarding.dobDayPlaceholder}
                    style={styles.dobBoxSmall}
                  />
                  <WellnestInput
                    value={dobMonth}
                    onChangeText={setDobMonth}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder={copy.onboarding.dobMonthPlaceholder}
                    accessibilityLabel={copy.onboarding.dobMonthPlaceholder}
                    style={styles.dobBoxSmall}
                  />
                  <WellnestInput
                    value={dobYear}
                    onChangeText={setDobYear}
                    keyboardType="number-pad"
                    maxLength={4}
                    placeholder={copy.onboarding.dobYearPlaceholder}
                    accessibilityLabel={copy.onboarding.dobYearPlaceholder}
                    style={styles.dobBoxYear}
                  />
                </View>
              </WellnestCard>
            ) : null}

            <WellnestCard tone="white">
              <Text style={styles.cardHeading}>{copy.onboarding.consentTitle}</Text>
              <Text style={styles.verifiedMeta}>{copy.onboarding.consentSubtitle}</Text>
              <WellnestSwitchRow
                title={copy.onboarding.storePlanTitle}
                subtitle={copy.onboarding.storePlanSub}
                value={storePlanConsent}
                onValueChange={setStorePlanConsent}
              />
              <WellnestSwitchRow
                title={copy.onboarding.shareClinicTitle}
                subtitle={copy.onboarding.shareClinicSub}
                value={shareClinicConsent}
                onValueChange={setShareClinicConsent}
              />
              <WellnestSwitchRow
                title={copy.onboarding.researchTitle}
                subtitle={copy.onboarding.researchSub}
                value={researchConsent}
                onValueChange={setResearchConsent}
              />
            </WellnestCard>

            <Text style={styles.copyAlert}>{copy.onboarding.notEmergencyNotice}</Text>

            <Pressable accessibilityRole="button" onPress={() => setNoticeOpen(true)}>
              <Text style={styles.noticeLink}>{copy.onboarding.readPrivacyNotice}</Text>
            </Pressable>

            {statusError ? <Text style={styles.errorBanner}>{statusError}</Text> : null}

            <WellnestButton
              label={agreeAndContinueMutation.isPending ? copy.common.saving : copy.onboarding.finishBtn}
              disabled={!actor || !storePlanConsent || agreeAndContinueMutation.isPending}
              onPress={() => agreeAndContinueMutation.mutate()}
            />

            {actor && mode === 'PERSONAL' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.replace('/(patient)')}
                style={styles.skipLink}
              >
                <Text style={styles.skipLinkText}>{copy.onboarding.continueDashboardLink}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <WellnestDialog
        visible={noticeOpen}
        title={copy.onboarding.modalNoticeTitle}
        subtitle={copy.onboarding.modalNoticeSub}
        primaryLabel={copy.common.done}
        onPrimaryPress={() => setNoticeOpen(false)}
        onRequestClose={() => setNoticeOpen(false)}
      >
        <Text style={styles.noticeModalText}>{copy.onboarding.modalNoticeBullets}</Text>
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
  sectionLabel: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 16,
    color: mobileTheme.colors.navy,
  },
  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: mobileTheme.radii.lg,
    borderWidth: 1.5,
    borderColor: mobileTheme.colors.borderStrong,
    backgroundColor: mobileTheme.colors.surfaceCard,
    padding: 14,
  },
  choiceCardActive: {
    borderColor: mobileTheme.colors.teal,
    backgroundColor: mobileTheme.colors.mint,
  },
  choiceIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: mobileTheme.colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceIconActive: {
    backgroundColor: mobileTheme.colors.teal,
  },
  choiceTitle: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 16,
    color: mobileTheme.colors.navy,
  },
  choiceSub: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
    color: mobileTheme.colors.textMuted,
    marginTop: 2,
  },
  gapCompact: {
    gap: 10,
  },
  compactCard: {
    gap: 8,
    paddingVertical: 12,
  },
  verifiedTitle: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 16,
    color: mobileTheme.colors.teal,
  },
  verifiedMeta: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
    color: mobileTheme.colors.textMuted,
  },
  patientName: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  fieldLabel: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.textBody,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  prefixBadge: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: mobileTheme.radii.md,
    borderWidth: 1,
    borderColor: mobileTheme.colors.borderStrong,
    backgroundColor: mobileTheme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefixText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 15,
    color: mobileTheme.colors.navy,
  },
  dobRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  dobBoxSmall: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 6,
    textAlign: 'center',
  },
  dobBoxYear: {
    flex: 1.4,
    minWidth: 0,
    paddingHorizontal: 6,
    textAlign: 'center',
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
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: mobileTheme.colors.border,
    backgroundColor: mobileTheme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelChipActive: {
    backgroundColor: mobileTheme.colors.navy,
    borderColor: mobileTheme.colors.navy,
  },
  channelText: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  channelTextActive: {
    color: mobileTheme.colors.textInverse,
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
  copyAlert: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    lineHeight: 19,
    color: mobileTheme.colors.crimson,
  },
  noticeLink: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.teal,
    textDecorationLine: 'underline',
  },
  errorBanner: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.crimson,
  },
  skipLink: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  skipLinkText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  noticeModalText: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 22,
    color: mobileTheme.colors.textBody,
  },
});
