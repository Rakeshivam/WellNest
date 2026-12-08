'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { LogOut, Send, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { VerificationStatusBadge } from '@/components/ui/VerificationStatusBadge';
import { wellnestApi } from '@/lib/api-client';

export default function ClinicianQueuePage() {
  const { session, isReady, logout } = useAuth();
  const [externalPatientRef, setExternalPatientRef] = useState('PAT-2026-881');
  const [encounterRef, setEncounterRef] = useState('ENC-2026-881');
  const [pathway, setPathway] = useState('Adult Elective Surgery Discharge');
  const [verificationDob, setVerificationDob] = useState('1990-06-15');
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isReady) {
    return <p className="text-sm text-slate-500">Loading clinician console...</p>;
  }

  if (!session || session.actor.kind !== 'STAFF') {
    return (
      <Card className="space-y-4">
        <CardTitle>Hospital Staff MFA Required</CardTitle>
        <p className="text-sm text-slate-600">
          Clinician, pharmacist, and coordinator workflows require facility-scoped authentication
          with mandatory TOTP MFA.
        </p>
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#0F4C5C] px-4 py-2 text-sm font-semibold text-white"
        >
          Sign In via Staff MFA
        </Link>
      </Card>
    );
  }

  async function handleIssueInvite(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const { data, error } = await wellnestApi.POST('/v1/clinician/invitations', {
        body: {
          externalPatientRef,
          encounterRef,
          pathway,
          verificationDob,
        },
      });
      if (error || !data) {
        setErrorMsg((error as { message?: string })?.message ?? 'Failed to issue invite.');
        return;
      }
      setIssuedCode(data.inviteCode);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
            <span className="text-sm font-bold text-slate-900">{session.actor.fullName}</span>
          </div>
          <p className="text-xs text-slate-600">
            {session.actor.facilityName} • Role: <strong>{session.actor.staffRole}</strong> • MFA
            Verified
          </p>
        </div>

        <Button
          variant="outline"
          onClick={() => void logout()}
          className="min-h-[40px] gap-1.5 px-3 py-2 text-xs"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </Button>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-4">
          <CardTitle className="flex items-center gap-2">
            <Send className="h-4 w-4 text-[#0F4C5C]" />
            Issue Patient Discharge Invite
          </CardTitle>
          <p className="text-xs text-slate-600">
            Generate a patient-verified invite code linked to an encounter. Patients accept this
            code on the Patient Portal or Expo Mobile App.
          </p>

          {issuedCode && (
            <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-950">
              Issued Invite Code: <strong className="font-mono text-sm">{issuedCode}</strong> (DOB{' '}
              <span className="font-mono">{verificationDob}</span>)
            </div>
          )}
          {errorMsg && (
            <div role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-900">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleIssueInvite} className="space-y-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">External Patient Reference</span>
              <input
                required
                value={externalPatientRef}
                onChange={(e) => setExternalPatientRef(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Encounter Reference</span>
              <input
                required
                value={encounterRef}
                onChange={(e) => setEncounterRef(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Pathway</span>
              <input
                required
                value={pathway}
                onChange={(e) => setPathway(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Patient DOB (YYYY-MM-DD)</span>
              <input
                required
                value={verificationDob}
                onChange={(e) => setVerificationDob(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </label>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? 'Issuing...' : 'Issue Invite Code'}
            </Button>
          </form>
        </Card>

        <Card className="space-y-3">
          <CardTitle>Phase 2 Clinical Workbench Preview</CardTitle>
          <p className="text-sm text-slate-600">
            Plan authoring, split-screen source PDF review, 3-bucket medication reconciliation, and
            immutable CarePlanVersion publication plug directly into these verified facility &amp;
            episode records in Phase 2.
          </p>
          <div className="flex flex-wrap gap-2">
            <VerificationStatusBadge state="STAFF_REVIEWED" />
            <VerificationStatusBadge state="CLINICIAN_CONFIRMED" />
            <VerificationStatusBadge state="DISCREPANCY_FLAGGED" />
          </div>
        </Card>
      </div>
    </div>
  );
}
