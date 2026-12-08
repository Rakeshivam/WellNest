'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Link2, Shield } from 'lucide-react';
import type { ConsentPurpose } from '@wellnest/validation';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { VerificationStatusBadge } from '@/components/ui/VerificationStatusBadge';
import { wellnestApi } from '@/lib/api-client';

const CONSENT_LABELS: { purpose: ConsentPurpose; title: string; desc: string }[] = [
  {
    purpose: 'CARE_PLAN_ACCESS',
    title: 'Care Plan Viewing',
    desc: 'Receive and view clinician-approved discharge plans in Wellnest.',
  },
  {
    purpose: 'CAREGIVER_SHARING',
    title: 'Caregiver Access',
    desc: 'Allow explicitly invited family caregivers to view permitted items.',
  },
  {
    purpose: 'NOTIFICATIONS',
    title: 'Privacy-Safe Reminders',
    desc: 'Receive generic push/SMS alerts without exposing diagnoses on lock screens.',
  },
  {
    purpose: 'PSEUDONYMOUS_ANALYTICS',
    title: 'Quality Metrics (Pseudonymous)',
    desc: 'Help hospitals measure discharge plan acknowledgement times safely.',
  },
];

export function HospitalPlansWorkspace() {
  const queryClient = useQueryClient();
  const [inviteCode, setInviteCode] = useState('WN-PILOT-1001');
  const [verificationDob, setVerificationDob] = useState('1988-04-12');
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const episodesQuery = useQuery({
    queryKey: ['my-episodes'],
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/me/episodes');
      if (error || !data) throw new Error('Could not load hospital episodes.');
      return data.episodes;
    },
  });

  const consentsQuery = useQuery({
    queryKey: ['my-consents'],
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/me/consents');
      if (error || !data) throw new Error('Could not load consents.');
      return data.consents;
    },
  });

  const acceptInviteMutation = useMutation({
    mutationFn: async () => {
      const key =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      const { data, error } = await wellnestApi.POST('/v1/invitations/accept', {
        headers: { 'Idempotency-Key': key },
        body: {
          inviteCode,
          verificationValue: verificationDob,
          consents: [
            { purpose: 'CARE_PLAN_ACCESS', granted: true },
            { purpose: 'NOTIFICATIONS', granted: true },
          ],
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Could not verify invite.');
      }
      return data;
    },
    onSuccess: (res) => {
      setInviteError(null);
      setInviteStatus(`Linked hospital episode (${res.pathway}) — status: ${res.status}`);
      void queryClient.invalidateQueries({ queryKey: ['my-episodes'] });
      void queryClient.invalidateQueries({ queryKey: ['my-consents'] });
    },
    onError: (err: Error) => {
      setInviteStatus(null);
      setInviteError(err.message);
    },
  });

  const toggleConsentMutation = useMutation({
    mutationFn: async (params: { purpose: ConsentPurpose; granted: boolean }) => {
      const { error } = await wellnestApi.POST('/v1/me/consents', {
        body: params,
      });
      if (error) throw new Error('Failed to update consent.');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['my-consents'] }),
  });

  function handleAcceptInvite(e: FormEvent) {
    e.preventDefault();
    acceptInviteMutation.mutate();
  }

  const episodes = episodesQuery.data ?? [];
  const consents = consentsQuery.data ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#0F4C5C]" />
              Link a Hospital Discharge Invite
            </CardTitle>
            <VerificationStatusBadge state="CLINICIAN_CONFIRMED" />
          </div>

          <p className="text-xs text-slate-600">
            Enter the invite code from your discharge desk and verify your date of birth to link
            your clinician-approved plan into this same Wellnest account.
          </p>

          {inviteStatus && (
            <div className="rounded-lg bg-teal-50 p-3 text-xs font-medium text-teal-900">
              {inviteStatus}
            </div>
          )}
          {inviteError && (
            <div role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-900">
              {inviteError}
            </div>
          )}

          <form onSubmit={handleAcceptInvite} className="space-y-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Clinic Invite Code</span>
              <input
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Date of Birth (YYYY-MM-DD)</span>
              <input
                required
                value={verificationDob}
                onChange={(e) => setVerificationDob(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </label>

            <Button type="submit" disabled={acceptInviteMutation.isPending} className="w-full">
              {acceptInviteMutation.isPending ? 'Verifying...' : 'Verify & Link Hospital Episode'}
            </Button>
          </form>
        </Card>

        <Card className="space-y-3">
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#0F766E]" />
            Linked Hospital Episodes ({episodes.length})
          </CardTitle>

          {episodes.length === 0 ? (
            <p className="text-sm text-slate-500">
              No hospital episodes linked yet. Use your clinic invite above (seeded test code:{' '}
              <code className="font-mono">WN-PILOT-1001</code> / DOB{' '}
              <code className="font-mono">1988-04-12</code>).
            </p>
          ) : (
            <div className="space-y-3">
              {episodes.map((ep) => (
                <div key={ep.episodeId} className="rounded-xl border border-teal-200 bg-teal-50/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#0F4C5C]">{ep.facilityName}</span>
                    <VerificationStatusBadge state="CLINICIAN_CONFIRMED" />
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{ep.pathway}</p>
                  <p className="text-xs text-slate-600">
                    Status: {ep.status} • Facility Emergency: {ep.emergencyPhone}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="space-y-4">
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[#0F4C5C]" />
          Granular DPDP Consent Controls
        </CardTitle>
        <p className="text-xs text-slate-600">
          Control each purpose independently. Note: your hospital retains official encounter records
          separately under healthcare regulations even if you withdraw app sharing.
        </p>

        <div className="space-y-3">
          {CONSENT_LABELS.map((item) => {
            const active = consents.some((c) => c.purpose === item.purpose && c.granted);
            return (
              <div
                key={item.purpose}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-600">{item.desc}</p>
                </div>
                <Button
                  variant={active ? 'primary' : 'outline'}
                  onClick={() =>
                    toggleConsentMutation.mutate({ purpose: item.purpose, granted: !active })
                  }
                  className="min-h-[36px] shrink-0 px-3 py-1 text-xs"
                >
                  {active ? 'Granted' : 'Grant'}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
