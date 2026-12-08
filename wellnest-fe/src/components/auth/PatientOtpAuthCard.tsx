'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, HelpCircle, Lock, Mail, Smartphone, User } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { wellnestApi } from '@/lib/api-client';

interface PatientOtpAuthCardProps {
  nextPath?: string;
}

const RESEND_COUNTDOWN_SECONDS = 28;

export function PatientOtpAuthCard({ nextPath = '/patient' }: PatientOtpAuthCardProps) {
  const router = useRouter();
  const { setSession } = useAuth();

  const [step, setStep] = useState<'REQUEST' | 'VERIFY'>('REQUEST');
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [otp, setOtp] = useState('');
  const [trustDevice, setTrustDevice] = useState(true);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  const detectedChannel: 'EMAIL' | 'SMS' = identifier.includes('@') ? 'EMAIL' : 'SMS';

  async function requestCode() {
    setErrorMsg(null);
    setBusy(true);
    try {
      const { data, error } = await wellnestApi.POST('/v1/auth/otp/request', {
        body: {
          identifier: identifier.trim(),
          channel: detectedChannel,
          fullName: fullName.trim() || undefined,
        },
      });
      if (error || !data) {
        setErrorMsg((error as { message?: string })?.message ?? 'Could not send verification code.');
        return;
      }
      setStep('VERIFY');
      setResendSeconds(RESEND_COUNTDOWN_SECONDS);
      setDevOtpHint(data.devOtpPreview ?? null);
    } finally {
      setBusy(false);
    }
  }

  function handleRequestSubmit(e: FormEvent) {
    e.preventDefault();
    void requestCode();
  }

  async function handleVerifySubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const { data, error } = await wellnestApi.POST('/v1/auth/otp/verify', {
        body: {
          identifier: identifier.trim(),
          otp: otp.trim(),
          fullName: fullName.trim() || undefined,
          deviceLabel: trustDevice ? 'Wellnest Trusted Browser' : 'Wellnest Temporary Browser',
        },
      });
      if (error || !data) {
        setErrorMsg((error as { message?: string })?.message ?? 'Invalid or expired code.');
        return;
      }
      setSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        actor: data.actor,
      });
      router.push(nextPath);
    } finally {
      setBusy(false);
    }
  }

  if (step === 'VERIFY') {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-[10px] bg-[#EAF7F3] text-[#0F766E]">
              <Lock className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span className="text-[10px] font-semibold tracking-[0.09em] text-[#0F4C5C]">
              STEP 2 OF 2
            </span>
          </div>

          <h2 className="font-heading text-[30px] font-bold leading-tight tracking-tight text-[#0F172A]">
            Enter your six-digit code
          </h2>
          <p className="text-[14px] text-[#475569]">
            Sent via {detectedChannel} to <strong className="text-[#0F172A]">{identifier}</strong>.
          </p>
        </div>

        {devOtpHint && (
          <div className="rounded-[10px] border border-[#CCFBF1] bg-[#EAF7F3] px-3.5 py-2.5 text-xs text-[#0F4C5C]">
            Local Dev OTP Preview: <strong className="font-mono text-sm">{devOtpHint}</strong>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="rounded-[10px] border border-[#E6ACB6] bg-[#FFF5F6] p-3 text-xs text-[#9F2940]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleVerifySubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-[13px] font-semibold text-[#0F172A]">Six-digit code</span>
            <input
              required
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="••••••"
              className="h-[46px] w-full rounded-[10px] border border-[#A2B3C0] px-3.5 text-center font-mono text-lg tracking-[0.35em] text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </label>

          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[#475569]">
              <input
                type="checkbox"
                checked={trustDevice}
                onChange={(e) => setTrustDevice(e.target.checked)}
                className="h-4 w-4 accent-[#0F766E]"
              />
              <span>Trust this device</span>
            </label>

            {resendSeconds > 0 ? (
              <span className="font-mono text-[#59687A]">
                Resend in 00:{String(resendSeconds).padStart(2, '0')}
              </span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void requestCode()}
                className="font-semibold text-[#0F766E] hover:underline"
              >
                Resend code
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={busy || otp.trim().length !== 6}
            className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#0F766E] text-[14px] font-semibold text-white transition-colors hover:bg-[#0B5D56] disabled:cursor-not-allowed disabled:bg-[#E1E8EC] disabled:text-[#475569]"
          >
            <span>{busy ? 'Verifying...' : 'Verify & Sign In'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setStep('REQUEST');
              setOtp('');
              setErrorMsg(null);
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Change phone number or email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-[10px] bg-[#EAF7F3] text-[#0F766E]">
            <Lock className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span className="text-[10px] font-semibold tracking-[0.09em] text-[#0F4C5C]">
            PATIENTS &amp; CAREGIVERS
          </span>
        </div>

        <h2 className="font-heading text-[31px] font-bold leading-tight tracking-tight text-[#0F172A]">
          Sign in to Wellnest
        </h2>
        <p className="text-[14px] leading-relaxed text-[#475569]">
          Use your phone number or email to manage personal reminders or accept a hospital invite.
        </p>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-[10px] border border-[#E6ACB6] bg-[#FFF5F6] p-3 text-xs text-[#9F2940]">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleRequestSubmit} className="space-y-3.5">
        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold text-[#0F172A]">Phone number or email</span>
          <div className="flex h-[44px] items-center gap-2.5 rounded-[10px] border border-[#A2B3C0] px-3 focus-within:border-[#0F766E]">
            {detectedChannel === 'EMAIL' ? (
              <Mail className="h-[17px] w-[17px] shrink-0 text-[#59687A]" aria-hidden="true" />
            ) : (
              <Smartphone className="h-[17px] w-[17px] shrink-0 text-[#59687A]" aria-hidden="true" />
            )}
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter your phone number or email"
              className="w-full text-[13px] text-[#0F172A] placeholder:text-[#59687A] focus:outline-none"
            />
          </div>
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold text-[#0F172A]">
            Full name <span className="font-normal text-[#59687A]">(for new personal accounts)</span>
          </span>
          <div className="flex h-[44px] items-center gap-2.5 rounded-[10px] border border-[#DDE5EB] px-3 focus-within:border-[#0F766E]">
            <User className="h-[17px] w-[17px] shrink-0 text-[#59687A]" aria-hidden="true" />
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Alex Morgan"
              className="w-full text-[13px] text-[#0F172A] placeholder:text-[#59687A] focus:outline-none"
            />
          </div>
        </label>

        <button
          type="submit"
          disabled={busy || identifier.trim().length < 5}
          className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#0F766E] text-[14px] font-semibold text-white transition-colors hover:bg-[#0B5D56] disabled:cursor-not-allowed disabled:bg-[#E1E8EC] disabled:text-[#475569]"
        >
          <span>{busy ? 'Sending...' : 'Send One-Time Code'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      <div className="h-px w-full bg-[#DDE5EB]" />

      <div className="space-y-1.5">
        <Link
          href="/invite"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0F766E] hover:underline"
        >
          <span>Have a clinic invite link or code?</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <p className="text-[12px] leading-relaxed text-[#475569]">
          Sign up freely for personal routines &amp; medicine reminders, or verify a clinic invite code
          to link your treating hospital&apos;s confirmed discharge plan.
        </p>
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={() => setShowHelp((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0F766E] hover:underline"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Lost phone or access issue?
        </button>
      </div>

      {showHelp && (
        <div className="rounded-[10px] bg-[#F1F5F9] p-3 text-xs leading-relaxed text-[#475569]">
          If you lost access to the phone or email tied to your hospital discharge plan, contact your
          clinic&apos;s Care Coordinator desk to re-issue a fresh single-use discharge invite.
        </div>
      )}
    </div>
  );
}
