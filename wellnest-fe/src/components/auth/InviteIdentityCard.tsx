'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Building2, Calendar, Info, ShieldCheck, Ticket } from 'lucide-react';
import type { InviteVerificationMethod } from '@wellnest/validation';
import { useAuth } from '@/components/providers/AuthProvider';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { wellnestApi } from '@/lib/api-client';
import { cn } from '@/lib/cn';

export function InviteIdentityCard({ initialCode = '' }: { initialCode?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session, isReady } = useAuth();

  const [inviteCode, setInviteCode] = useState(initialCode);
  const [method, setMethod] = useState<InviteVerificationMethod>('DOB');
  const [verificationValue, setVerificationValue] = useState('');
  const [careCoordinationConsent, setCareCoordinationConsent] = useState(false);
  const [remindersConsent, setRemindersConsent] = useState(true);
  const [feedbackConsent, setFeedbackConsent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const normalizedCode = inviteCode.trim().toUpperCase();

  const previewQuery = useQuery({
    queryKey: ['invite-preview', normalizedCode],
    enabled: normalizedCode.length >= 6,
    retry: false,
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/invitations/preview/{code}', {
        params: { path: { code: normalizedCode } },
      });
      if (error || !data) throw new Error('Invite code not found.');
      return data;
    },
  });

  const acceptMutation = useMutation({
    mutationFn: async () => {
      const idempotencyKey =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      const { data, error } = await wellnestApi.POST('/v1/invitations/accept', {
        headers: { 'Idempotency-Key': idempotencyKey },
        body: {
          inviteCode: normalizedCode,
          verificationMethod: method,
          verificationValue: verificationValue.trim(),
          consents: [
            { purpose: 'CARE_PLAN_ACCESS', granted: careCoordinationConsent },
            { purpose: 'NOTIFICATIONS', granted: remindersConsent },
            { purpose: 'PSEUDONYMOUS_ANALYTICS', granted: feedbackConsent },
          ],
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Could not verify invite.');
      }
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['my-episodes'] });
      router.push('/patient');
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const canSubmit =
    Boolean(session && session.actor.kind !== 'STAFF') &&
    careCoordinationConsent &&
    verificationValue.trim().length >= 2 &&
    normalizedCode.length >= 6;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    acceptMutation.mutate();
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-[10px] bg-[#EAF7F3] text-[#0F766E]">
            <Ticket className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span className="text-[10px] font-semibold tracking-[0.09em] text-[#0F4C5C]">
            CLINIC DISCHARGE INVITE
          </span>
        </div>
        <h2 className="font-heading text-[30px] font-bold leading-tight tracking-tight text-[#0F172A]">
          Verify your identity
        </h2>
        <p className="text-[13px] text-[#475569]">
          Check the care team below before accepting your invitation.
        </p>
      </div>

      {isReady && (!session || session.actor.kind === 'STAFF') && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#0F766E]/30 bg-[#EAF7F3] p-3 text-xs text-[#0F4C5C]">
          <span>First sign in with OTP so we know which Wellnest account to link.</span>
          <Link
            href={`/login?next=${encodeURIComponent(`/invite?code=${normalizedCode}`)}`}
            className="font-semibold text-[#0F766E] underline"
          >
            Sign in with OTP &rarr;
          </Link>
        </div>
      )}

      <label className="block space-y-1">
        <span className="text-[12px] font-semibold text-[#0F172A]">Clinic invite code</span>
        <input
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value)}
          placeholder="e.g. WN-PILOT-1002"
          className="h-[42px] w-full rounded-[10px] border border-[#A2B3C0] px-3 font-mono text-[13px] uppercase text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
        />
      </label>

      {previewQuery.data && (
        <div className="flex items-center gap-2.5 rounded-[10px] bg-[#EAF7F3] px-3 py-2.5">
          <Building2 className="h-[18px] w-[18px] shrink-0 text-[#0F4C5C]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[#0F4C5C]">
              {previewQuery.data.facilityName}
            </p>
            <p className="truncate text-[11px] text-[#475569]">{previewQuery.data.pathway}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F4C5C]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
            Care Team
          </span>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="rounded-[10px] border border-[#E6ACB6] bg-[#FFF5F6] p-3 text-xs text-[#9F2940]">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'DOB', label: 'Patient DOB' },
                { id: 'ENCOUNTER_LAST4', label: 'Encounter last 4' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setMethod(opt.id);
                  setVerificationValue('');
                }}
                className={cn(
                  'rounded-[8px] border px-2 py-1.5 text-[12px] font-semibold transition-colors',
                  method === opt.id
                    ? 'border-[#0F766E] bg-[#EAF7F3] text-[#0F4C5C]'
                    : 'border-[#DDE5EB] bg-white text-[#475569]',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="block space-y-1">
            <span className="text-[13px] font-semibold text-[#0F172A]">
              {method === 'DOB' ? 'Patient date of birth' : 'Last 4 characters of encounter ID'}
            </span>
            <div className="flex h-[44px] items-center gap-2 rounded-[10px] border border-[#A2B3C0] px-3 focus-within:border-[#0F766E]">
              <input
                required
                value={verificationValue}
                onChange={(e) => setVerificationValue(e.target.value)}
                placeholder={method === 'DOB' ? 'YYYY-MM-DD (e.g. 1958-03-14)' : 'e.g. 1002'}
                className="w-full font-mono text-[13px] text-[#0F172A] focus:outline-none"
              />
              <Calendar className="h-[17px] w-[17px] shrink-0 text-[#59687A]" aria-hidden="true" />
            </div>
          </label>
        </div>

        <div className="flex gap-2.5 rounded-[10px] bg-[#F1F5F9] p-3 text-[12px] leading-snug">
          <Info className="mt-0.5 h-[17px] w-[17px] shrink-0 text-[#0F4C5C]" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#0F4C5C]">What Wellnest does—and doesn’t do</p>
            <p className="mt-0.5 text-[#475569]">
              Wellnest supports follow-up after discharge. It isn’t a diagnosis service or your
              hospital’s electronic health record (EHR).
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-[13px] font-semibold text-[#0F172A]">Your data choices · DPDP consent</p>

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold text-[#0F172A]">Care coordination · Required</p>
              <p className="text-[12px] text-[#475569]">
                Use my details to verify my invite and coordinate follow-up.
              </p>
            </div>
            <ToggleSwitch
              checked={careCoordinationConsent}
              onChange={setCareCoordinationConsent}
              label="Care coordination required consent"
            />
          </div>

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold text-[#0F172A]">Care reminders · Optional</p>
              <p className="text-[12px] text-[#475569]">
                Send me reminders about my recovery plan.
              </p>
            </div>
            <ToggleSwitch
              checked={remindersConsent}
              onChange={setRemindersConsent}
              label="Care reminders optional consent"
            />
          </div>

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold text-[#0F172A]">Service feedback · Optional</p>
              <p className="text-[12px] text-[#475569]">
                Contact me about my experience with Wellnest.
              </p>
            </div>
            <ToggleSwitch
              checked={feedbackConsent}
              onChange={setFeedbackConsent}
              label="Service feedback optional consent"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={!canSubmit || acceptMutation.isPending}
          className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#0F766E] text-[14px] font-semibold text-white transition-colors hover:bg-[#0B5D56] disabled:cursor-not-allowed disabled:bg-[#E1E8EC] disabled:text-[#475569]"
        >
          <span>{acceptMutation.isPending ? 'Verifying...' : 'Confirm & continue'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-center gap-5 text-center">
        {session && session.actor.kind !== 'STAFF' ? (
          <Link
            href="/patient"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Patient Portal
          </Link>
        ) : (
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to sign-in
          </Link>
        )}
        <Link
          href="/"
          className="text-[13px] font-medium text-[#526570] hover:text-[#0F4C5C] hover:underline"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
