'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Smartphone, Stethoscope } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { wellnestApi } from '@/lib/api-client';

type LoginTab = 'PERSONAL' | 'STAFF';

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [tab, setTab] = useState<LoginTab>('PERSONAL');

  // Personal OTP state
  const [channel, setChannel] = useState<'EMAIL' | 'SMS'>('EMAIL');
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  // Staff MFA state
  const [facilitySlug, setFacilitySlug] = useState('wellnest-pilot');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleRequestOtp(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const { data, error } = await wellnestApi.POST('/v1/auth/otp/request', {
        body: {
          identifier,
          channel,
          fullName: fullName.trim() || undefined,
        },
      });
      if (error || !data) {
        setErrorMsg((error as { message?: string })?.message ?? 'Could not send OTP.');
        return;
      }
      setOtpSent(true);
      setDevOtpHint(data.devOtpPreview ?? null);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const { data, error } = await wellnestApi.POST('/v1/auth/otp/verify', {
        body: {
          identifier,
          otp,
          fullName: fullName.trim() || undefined,
          deviceLabel: 'Wellnest Web Portal',
        },
      });
      if (error || !data) {
        setErrorMsg((error as { message?: string })?.message ?? 'Invalid or expired OTP.');
        return;
      }
      setSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        actor: data.actor,
      });
      router.push('/patient');
    } finally {
      setBusy(false);
    }
  }

  async function handleStaffLogin(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const { data, error } = await wellnestApi.POST('/v1/auth/staff/login', {
        body: {
          facilitySlug,
          email: staffEmail,
          password: staffPassword,
          totpCode,
          deviceLabel: 'Wellnest Clinician Console',
        },
      });
      if (error || !data) {
        setErrorMsg(
          (error as { message?: string })?.message ?? 'Invalid staff credentials or MFA code.',
        );
        return;
      }
      setSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        actor: data.actor,
      });
      router.push('/clinician');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-xl font-bold text-[#0F4C5C]">
          Wellnest
        </Link>
        <span className="text-xs font-medium text-slate-500">
          Dual-Mode • Personal Tracker &amp; Clinical Handoff
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-5">
        <Card className="space-y-4 bg-[#0F4C5C] text-white md:col-span-2">
          <ShieldCheck className="h-8 w-8 text-teal-200" aria-hidden="true" />
          <h1 className="text-2xl font-bold">Calm, verified care at home</h1>
          <p className="text-sm text-teal-100">
            Register your own personal care routine &amp; medicine reminders anytime, or link a
            hospital-verified discharge plan using your clinic invite code.
          </p>
          <ul className="space-y-2 border-t border-teal-700 pt-4 text-xs text-teal-100">
            <li>• Clear provenance: Self-entered vs Clinician-confirmed</li>
            <li>• Scoped, revocable caregiver permissions</li>
            <li>• Clinician login protected by mandatory MFA</li>
          </ul>
        </Card>

        <Card className="space-y-5 md:col-span-3">
          <div className="flex gap-2 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('PERSONAL');
                setErrorMsg(null);
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition ${
                tab === 'PERSONAL' ? 'bg-white text-[#0F4C5C] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              Patient / Personal
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('STAFF');
                setErrorMsg(null);
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition ${
                tab === 'STAFF' ? 'bg-white text-[#0F4C5C] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Stethoscope className="h-4 w-4" />
              Clinician MFA
            </button>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
              {errorMsg}
            </div>
          )}

          {tab === 'PERSONAL' ? (
            !otpSent ? (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <CardTitle>Create Account or Sign In</CardTitle>
                <p className="text-xs text-slate-500">
                  New users automatically get a personal account on OTP verification.
                </p>

                <div className="flex gap-2">
                  {(['EMAIL', 'SMS'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setChannel(c)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                        channel === c
                          ? 'border-[#0F4C5C] bg-teal-50 text-[#0F4C5C]'
                          : 'border-slate-300 text-slate-600'
                      }`}
                    >
                      {c === 'EMAIL' ? 'Email OTP' : 'Phone SMS OTP'}
                    </button>
                  ))}
                </div>

                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-slate-700">Full Name (for new signup)</span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rakesh Kushwaha"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-slate-700">
                    {channel === 'EMAIL' ? 'Email Address' : 'Phone Number (+91...)'}
                  </span>
                  <input
                    required
                    type={channel === 'EMAIL' ? 'email' : 'tel'}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={channel === 'EMAIL' ? 'you@example.com' : '+919876543210'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <Button type="submit" disabled={busy} className="w-full">
                  {busy ? 'Sending code...' : 'Send 6-Digit OTP'}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <CardTitle>Enter 6-Digit OTP</CardTitle>
                <p className="text-xs text-slate-600">
                  Sent to <strong>{identifier}</strong>.
                </p>

                {devOtpHint && (
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900">
                    Local Dev OTP Preview: <strong className="font-mono">{devOtpHint}</strong>
                  </div>
                )}

                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-slate-700">Verification Code</span>
                  <input
                    required
                    maxLength={6}
                    pattern="\d{6}"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="6-digit OTP"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-base tracking-widest"
                  />
                </label>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setOtpSent(false);
                      setOtp('');
                    }}
                    className="flex-1"
                  >
                    Back
                  </Button>
                  <Button type="submit" disabled={busy} className="flex-1">
                    {busy ? 'Verifying...' : 'Verify & Continue'}
                  </Button>
                </div>
              </form>
            )
          ) : (
            <form onSubmit={handleStaffLogin} className="space-y-4">
              <CardTitle>Clinician / Staff Login (MFA Required)</CardTitle>
              <p className="text-xs text-slate-500">
                Staff accounts are provisioned by your facility admin; self-signup is disabled.
              </p>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700">Facility Slug</span>
                <input
                  required
                  value={facilitySlug}
                  onChange={(e) => setFacilitySlug(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700">Staff Email</span>
                <input
                  required
                  type="email"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="dr.rao@wellnest.local"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700">Password</span>
                <input
                  required
                  type="password"
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700">6-Digit Authenticator MFA Code</span>
                <input
                  required
                  maxLength={6}
                  pattern="\d{6}"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="000000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-base tracking-widest"
                />
              </label>

              <Button type="submit" disabled={busy} className="w-full">
                {busy ? 'Signing in...' : 'Verify MFA & Open Console'}
              </Button>
            </form>
          )}
        </Card>
      </div>
    </main>
  );
}
