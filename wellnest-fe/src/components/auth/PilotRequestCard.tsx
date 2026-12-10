'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Mail } from 'lucide-react';
import { wellnestApi } from '@/lib/api-client';

const PATHWAY_OPTIONS = [
  'Adult Elective Surgery Discharge',
  'Orthopedic Joint Recovery',
  'Cardiac & Telemetry Transition',
  'General Internal Medicine',
] as const;

export function PilotRequestCard() {
  const [hospitalName, setHospitalName] = useState('');
  const [pathway, setPathway] = useState<string>(PATHWAY_OPTIONS[0]);
  const [safetyLeadName, setSafetyLeadName] = useState('');
  const [safetyLeadWorkEmail, setSafetyLeadWorkEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const { data, error } = await wellnestApi.POST('/v1/pilot-requests', {
        body: {
          hospitalName: hospitalName.trim(),
          pathway,
          safetyLeadName: safetyLeadName.trim(),
          safetyLeadWorkEmail: safetyLeadWorkEmail.trim(),
        },
      });
      if (error || !data) {
        setErrorMsg((error as { message?: string })?.message ?? 'Could not submit pilot inquiry.');
        return;
      }
      setSubmittedRef(data.requestId);
    } finally {
      setBusy(false);
    }
  }

  if (submittedRef) {
    return (
      <div className="space-y-5 text-center">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF7F3] text-[#0F766E]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h2 className="font-heading text-[28px] font-bold text-[#0F172A]">
            Pilot request received
          </h2>
          <p className="text-[14px] text-[#475569]">
            Thank you, <strong>{safetyLeadName}</strong>. Reference ID:{' '}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs">
              {submittedRef.slice(0, 8)}
            </code>
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex h-[46px] items-center justify-center rounded-[10px] bg-[#0F766E] px-6 text-sm font-semibold text-white"
        >
          Return to Wellnest Home
        </Link>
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
            HOSPITAL PARTNERS
          </span>
        </div>

        <h2 className="font-heading text-[31px] font-bold leading-tight tracking-tight text-[#0F172A]">
          Request a hospital pilot
        </h2>
        <p className="text-[14px] text-[#475569]">
          Tell us how your hospital handles discharge today and who will lead clinical safety.
        </p>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-[10px] border border-[#E6ACB6] bg-[#FFF5F6] p-3 text-xs text-[#9F2940]">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold text-[#0F172A]">Hospital name</span>
          <div className="flex h-[44px] items-center gap-2.5 rounded-[10px] border border-[#A2B3C0] px-3 focus-within:border-[#0F766E]">
            <Building2 className="h-[17px] w-[17px] shrink-0 text-[#59687A]" aria-hidden="true" />
            <input
              required
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              placeholder="Enter your hospital name"
              className="w-full text-[13px] text-[#0F172A] placeholder:text-[#59687A] focus:outline-none"
            />
          </div>
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold text-[#0F172A]">Discharge pathway</span>
          <select
            value={pathway}
            onChange={(e) => setPathway(e.target.value)}
            className="h-[44px] w-full rounded-[10px] border border-[#A2B3C0] bg-white px-3 text-[13px] text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
          >
            {PATHWAY_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold text-[#0F172A]">Clinical safety lead name</span>
          <input
            required
            value={safetyLeadName}
            onChange={(e) => setSafetyLeadName(e.target.value)}
            placeholder="Enter full name"
            className="h-[44px] w-full rounded-[10px] border border-[#A2B3C0] px-3 text-[13px] text-[#0F172A] placeholder:text-[#59687A] focus:border-[#0F766E] focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold text-[#0F172A]">
            Clinical safety lead work email
          </span>
          <div className="flex h-[44px] items-center gap-2.5 rounded-[10px] border border-[#A2B3C0] px-3 focus-within:border-[#0F766E]">
            <Mail className="h-[17px] w-[17px] shrink-0 text-[#59687A]" aria-hidden="true" />
            <input
              required
              type="email"
              value={safetyLeadWorkEmail}
              onChange={(e) => setSafetyLeadWorkEmail(e.target.value)}
              placeholder="name@hospital.org"
              className="w-full text-[13px] text-[#0F172A] placeholder:text-[#59687A] focus:outline-none"
            />
          </div>
        </label>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#0F766E] text-[14px] font-semibold text-white transition-colors hover:bg-[#0B5D56] disabled:opacity-50"
        >
          <span>{busy ? 'Submitting...' : 'Submit pilot request'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <p className="text-[11px] text-[#59687A]">
          Please use work contact details and don’t include patient information.
        </p>
      </form>

      <div className="flex flex-wrap items-center justify-center gap-5 text-center">
        <Link
          href="/login?mode=staff"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to staff sign-in
        </Link>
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
