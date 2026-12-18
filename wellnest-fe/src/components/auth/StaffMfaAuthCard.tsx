'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Building2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { wellnestApi } from '@/lib/api-client';

interface StaffMfaAuthCardProps {
  readonly variant?: 'STAFF' | 'SUPER_ADMIN';
  readonly stayOnSuccess?: boolean;
}

export function StaffMfaAuthCard({
  variant = 'STAFF',
  stayOnSuccess = false,
}: StaffMfaAuthCardProps) {
  const router = useRouter();
  const { setSession } = useAuth();
  const isSuperAdminFlow = variant === 'SUPER_ADMIN';

  const [step, setStep] = useState<'CREDENTIALS' | 'MFA'>('CREDENTIALS');
  const [facilitySlug, setFacilitySlug] = useState(
    process.env.NODE_ENV === 'production' ? '' : 'wellnest-pilot',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleContinueCredentials(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStep('MFA');
  }

  async function handleVerifyMfa(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const { data, error } = await wellnestApi.POST('/v1/auth/staff/login', {
        body: {
          facilitySlug: facilitySlug.trim(),
          email: email.trim(),
          password,
          totpCode: totpCode.trim(),
          deviceLabel: 'Wellnest Clinician Console',
        },
      });
      if (error || !data) {
        setErrorMsg(
          (error as { message?: string })?.message ?? 'Invalid staff credentials or authenticator code.',
        );
        return;
      }
      if (isSuperAdminFlow && data.actor.staffRole !== 'SYSTEM_ADMIN') {
        setErrorMsg(
          `Signed in role "${data.actor.staffRole ?? 'STAFF'}" does not have Platform Super-Admin (SYSTEM_ADMIN) privileges.`,
        );
        return;
      }
      setSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        actor: data.actor,
      });
      if (stayOnSuccess) {
        return;
      }
      if (data.actor.staffRole === 'SYSTEM_ADMIN') {
        router.push('/admin');
      } else if (data.actor.staffRole === 'FACILITY_ADMIN') {
        router.push('/governance');
      } else {
        router.push('/clinician');
      }
    } finally {
      setBusy(false);
    }
  }

  if (step === 'MFA') {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-[10px] bg-[#EAF7F3] text-[#0F766E]">
              <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span className="text-[10px] font-semibold tracking-[0.09em] text-[#0F4C5C]">
              STEP 2 OF 2
            </span>
          </div>
          <h2 className="font-heading text-[30px] font-bold leading-tight tracking-tight text-[#0F172A]">
            Verify with your authenticator
          </h2>
          <p className="text-[14px] text-[#475569]">
            Enter the 6-digit TOTP code for <strong className="text-[#0F172A]">{email}</strong>.
          </p>
        </div>

        {errorMsg && (
          <div role="alert" className="rounded-[10px] border border-[#E6ACB6] bg-[#FFF5F6] p-3 text-xs text-[#9F2940]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleVerifyMfa} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-[13px] font-semibold text-[#0F172A]">Authenticator 6-digit code</span>
            <input
              required
              inputMode="numeric"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              placeholder="••••••"
              className="h-[46px] w-full rounded-[10px] border border-[#A2B3C0] px-3.5 text-center font-mono text-lg tracking-[0.35em] text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={busy || totpCode.trim().length !== 6}
            className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#0F766E] text-[14px] font-semibold text-white transition-colors hover:bg-[#0B5D56] disabled:cursor-not-allowed disabled:bg-[#E1E8EC] disabled:text-[#475569]"
          >
            <span>
              {busy
                ? 'Authenticating...'
                : isSuperAdminFlow
                  ? 'Verify MFA & Open Admin Console'
                  : 'Verify MFA & Open Console'}
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <div className="flex gap-2.5 rounded-[10px] bg-[#F1F5F9] p-3 text-xs leading-relaxed text-[#475569]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#0F4C5C]" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#0F4C5C]">Can’t access your authenticator?</p>
            <p>
              Contact your Facility Admin to recover staff access. Staff accounts require hardware or
              TOTP verification before clinical data access.
            </p>
          </div>
        </div>

        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setStep('CREDENTIALS');
              setErrorMsg(null);
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to staff sign-in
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
            <Building2 className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span className="text-[10px] font-semibold tracking-[0.09em] text-[#0F4C5C]">
            {isSuperAdminFlow ? 'PLATFORM SUPER-ADMIN' : 'HOSPITAL CLINICAL TEAM'}
          </span>
        </div>

        <h2 className="font-heading text-[31px] font-bold leading-tight tracking-tight text-[#0F172A]">
          {isSuperAdminFlow ? 'Super Admin sign-in' : 'Hospital staff sign-in'}
        </h2>
        <p className="text-[14px] text-[#475569]">
          {isSuperAdminFlow
            ? 'Platform-level authentication for multi-tenant provisioning. SYSTEM_ADMIN MFA required.'
            : 'Facility-scoped authentication. MFA verification is required after sign-in.'}
        </p>
      </div>

      <div className="rounded-[10px] border border-[#DDE5EB] bg-[#F8FAFC] p-3 text-xs text-[#475569]">
        <p className="font-semibold text-[#0F4C5C]">
          {isSuperAdminFlow ? 'Platform Control Plane' : 'Sign in with Hospital SSO'}
        </p>
        <p className="mt-0.5">
          {isSuperAdminFlow
            ? process.env.NODE_ENV === 'production'
              ? 'Platform governance access requires multi-factor TOTP authenticator verification.'
              : 'Use dev.admin@wellnest.local (facility slug: wellnest-pilot) with your 6-digit TOTP authenticator.'
            : process.env.NODE_ENV === 'production'
              ? 'Enterprise OIDC / SAML federation · MFA verification required after sign-in.'
              : 'OIDC / SAML · MFA required after SSO (use facility slug below for local dev).'}
        </p>
        {process.env.NODE_ENV !== 'production' && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#E2E8F0] pt-2">
            <span className="font-semibold text-[#0F766E]">Quick fill (dev):</span>
            {(isSuperAdminFlow
              ? [{ label: 'Super Admin', email: 'dev.admin@wellnest.local' }]
              : [
                  { label: 'Clinician', email: 'dr.rao@wellnest.local' },
                  { label: 'Pharmacist', email: 'priya.shah@wellnest.local' },
                  { label: 'Facility Admin', email: 'olivia.chen@wellnest.local' },
                ]
            ).map((preset) => (
              <button
                key={preset.email}
                type="button"
                onClick={() => {
                  setFacilitySlug('wellnest-pilot');
                  setEmail(preset.email);
                  setPassword('WellnestDoc#2026');
                }}
                className="rounded border border-[#CBD5E1] bg-white px-2 py-0.5 text-[11px] font-medium text-[#0F4C5C] hover:bg-[#ECFDF5]"
              >
                {preset.label}
              </button>
            ))}
            <span className="ml-auto font-mono text-[10px] text-[#64748B]">
              TOTP: JBSWY3DPEHPK3PXP
            </span>
          </div>
        )}
      </div>

      <form onSubmit={handleContinueCredentials} className="space-y-3.5">
        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold text-[#0F172A]">Facility slug</span>
          <input
            required
            value={facilitySlug}
            onChange={(e) => setFacilitySlug(e.target.value)}
            placeholder={isSuperAdminFlow ? 'wellnest-care' : 'apollo-transition'}
            className="h-[44px] w-full rounded-[10px] border border-[#A2B3C0] px-3 font-mono text-[13px] text-[#0F172A] placeholder:text-[#59687A] focus:border-[#0F766E] focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold text-[#0F172A]">Staff email</span>
          <div className="flex h-[44px] items-center gap-2.5 rounded-[10px] border border-[#A2B3C0] px-3 focus-within:border-[#0F766E]">
            <Mail className="h-[17px] w-[17px] shrink-0 text-[#59687A]" aria-hidden="true" />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                process.env.NODE_ENV === 'production'
                  ? isSuperAdminFlow
                    ? 'admin@wellnest.care'
                    : 'clinician@hospital.org'
                  : isSuperAdminFlow
                    ? 'dev.admin@wellnest.local'
                    : 'dr.rao@wellnest.local'
              }
              className="w-full text-[13px] text-[#0F172A] placeholder:text-[#59687A] focus:outline-none"
            />
          </div>
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold text-[#0F172A]">Password</span>
          <input
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            className="h-[44px] w-full rounded-[10px] border border-[#A2B3C0] px-3 text-[13px] text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
          />
        </label>

        <button
          type="submit"
          className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#0F766E] text-[14px] font-semibold text-white transition-colors hover:bg-[#0B5D56]"
        >
          <span>Continue with staff email</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
