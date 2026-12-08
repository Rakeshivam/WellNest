'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Shield, UserPlus, UserX, X } from 'lucide-react';
import type { CaregiverScope, ConsentPurpose } from '@wellnest/validation';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { wellnestApi } from '@/lib/api-client';
import { useCaregiverGrantsQuery, useConsentsQuery } from '@/lib/patient-portal-queries';

const CONSENT_LABELS: { purpose: ConsentPurpose; title: string; desc: string }[] = [
  {
    purpose: 'CARE_PLAN_ACCESS',
    title: 'Care coordination & plan viewing',
    desc: 'Receive and view clinician-approved discharge plans in Wellnest.',
  },
  {
    purpose: 'CAREGIVER_SHARING',
    title: 'Caregiver permission sharing',
    desc: 'Allow explicitly invited family caregivers to view selected sections.',
  },
  {
    purpose: 'NOTIFICATIONS',
    title: 'Privacy-safe reminders',
    desc: 'Generic notifications without diagnoses or medication names on lock screens.',
  },
  {
    purpose: 'PSEUDONYMOUS_ANALYTICS',
    title: 'Service feedback & safety metrics',
    desc: 'Help hospitals measure discharge clarity without exposing your identity.',
  },
];

interface DraftScopesState {
  viewPlan: boolean;
  viewTasks: boolean;
  excludeMeds: boolean;
  daysValid: number;
}

function buildScopesArray(s: { viewPlan: boolean; viewTasks: boolean; excludeMeds: boolean }): CaregiverScope[] {
  const result: CaregiverScope[] = [];
  if (s.viewPlan) result.push('VIEW_PLAN', 'VIEW_APPOINTMENTS');
  if (s.viewTasks) result.push('VIEW_TASKS', 'COMPLETE_PATIENT_TASKS');
  if (!s.excludeMeds) result.push('VIEW_MEDICATIONS');
  if (result.length === 0) result.push('VIEW_PLAN');
  return result;
}

export function CaregiverAccessTab() {
  const queryClient = useQueryClient();
  const grantsQuery = useCaregiverGrantsQuery(true);
  const consentsQuery = useConsentsQuery(true);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [caregiverName, setCaregiverName] = useState('');
  const [caregiverContact, setCaregiverContact] = useState('');
  const [newGrantScopes, setNewGrantScopes] = useState<DraftScopesState>({
    viewPlan: true,
    viewTasks: true,
    excludeMeds: true,
    daysValid: 14,
  });
  const [grantEdits, setGrantEdits] = useState<Record<string, DraftScopesState>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const expiresAt = new Date(
        Date.now() + newGrantScopes.daysValid * 24 * 60 * 60 * 1000,
      ).toISOString();
      const { data, error } = await wellnestApi.POST('/v1/caregivers/invitations', {
        body: {
          caregiverName: caregiverName.trim(),
          caregiverPhoneOrEmail: caregiverContact.trim(),
          scopes: buildScopesArray(newGrantScopes),
          expiresAt,
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Could not invite caregiver.');
      }
      return data;
    },
    onSuccess: (res) => {
      setCaregiverName('');
      setCaregiverContact('');
      setInviteModalOpen(false);
      setErrorMsg(null);
      setStatusMessage(`Shared access granted to ${res.caregiverName}.`);
      void queryClient.invalidateQueries({ queryKey: ['caregiver-grants'] });
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const updateGrantMutation = useMutation({
    mutationFn: async (params: { id: string; state: DraftScopesState }) => {
      const expiresAt = new Date(
        Date.now() + params.state.daysValid * 24 * 60 * 60 * 1000,
      ).toISOString();
      const { error } = await wellnestApi.PATCH('/v1/caregivers/grants/{id}', {
        params: { path: { id: params.id } },
        body: {
          scopes: buildScopesArray(params.state),
          expiresAt,
        },
      });
      if (error) throw new Error('Could not update caregiver settings.');
    },
    onSuccess: () => {
      setStatusMessage('Access settings saved cleanly.');
      void queryClient.invalidateQueries({ queryKey: ['caregiver-grants'] });
    },
  });

  const revokeGrantMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await wellnestApi.DELETE('/v1/caregivers/grants/{id}', {
        params: { path: { id } },
      });
      if (error) throw new Error('Failed to revoke caregiver access.');
    },
    onSuccess: () => {
      setStatusMessage('Caregiver access revoked immediately.');
      void queryClient.invalidateQueries({ queryKey: ['caregiver-grants'] });
    },
  });

  const toggleConsentMutation = useMutation({
    mutationFn: async (params: { purpose: ConsentPurpose; granted: boolean }) => {
      const { error } = await wellnestApi.POST('/v1/me/consents', {
        body: params,
      });
      if (error) throw new Error('Failed to update privacy choice.');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['my-consents'] }),
  });

  function handleInviteSubmit(e: FormEvent) {
    e.preventDefault();
    inviteMutation.mutate();
  }

  const grants = grantsQuery.data ?? [];
  const activeGrants = grants.filter((g) => g.active);
  const consents = consentsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[12px] font-semibold tracking-wider text-[#0F766E]">
            PRIVACY BY DESIGN
          </p>
          <h1 className="font-heading text-[32px] font-bold text-[#0F4C5C]">Caregiver access</h1>
          <p className="text-[16px] text-[#526570]">
            Choose exactly who sees your care details, which sections stay private, and when access
            expires.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setInviteModalOpen(true)}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-[8px] bg-[#0F766E] px-5 py-2.5 text-[15px] font-semibold text-white hover:bg-[#0B5D56]"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Invite caregiver</span>
        </button>
      </div>

      {statusMessage && (
        <div className="rounded-[10px] border border-[#0F766E]/30 bg-[#EDF7F5] p-3.5 text-sm font-medium text-[#0F766E]">
          {statusMessage}
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="rounded-[10px] border border-[#E6ACB6] bg-[#FFF5F6] p-3.5 text-sm text-[#9F2940]">
          {errorMsg}
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {activeGrants.length === 0 ? (
            <div className="space-y-3 rounded-[12px] border border-[#DCE5E9] bg-white p-6">
              <h2 className="font-heading text-[20px] font-bold text-[#0F4C5C]">
                No active caregiver shares
              </h2>
              <p className="text-sm text-[#526570]">
                Only you can see your care plan and routines right now. Invite a trusted family
                member if you want help tracking tasks.
              </p>
              <button
                type="button"
                onClick={() => setInviteModalOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] border border-[#71868F] px-4 py-2 text-sm font-semibold text-[#0F4C5C]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Invite a caregiver
              </button>
            </div>
          ) : (
            activeGrants.map((g) => {
              const state: DraftScopesState = grantEdits[g.id] ?? {
                viewPlan: g.scopes.includes('VIEW_PLAN'),
                viewTasks: g.scopes.includes('VIEW_TASKS'),
                excludeMeds: !g.scopes.includes('VIEW_MEDICATIONS'),
                daysValid: 14,
              };

              const updateLocal = (patch: Partial<DraftScopesState>) =>
                setGrantEdits((prev) => ({ ...prev, [g.id]: { ...state, ...patch } }));

              return (
                <section
                  key={g.id}
                  className="space-y-5 rounded-[12px] border border-[#DCE5E9] bg-white p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-[22px] font-bold text-[#0F4C5C]">
                        {g.caregiverName} permissions
                      </h2>
                      <p className="text-sm text-[#526570]">{g.caregiverContact}</p>
                    </div>
                    <span className="rounded-full bg-[#EDF7F5] px-3 py-1 text-xs font-semibold text-[#0F766E]">
                      ACTIVE
                    </span>
                  </div>

                  <div className="space-y-3 border-t border-b border-[#DCE5E9] py-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-[15px] font-semibold text-[#18343D]">View Plan</p>
                        <p className="text-xs text-[#526570]">
                          Wound care, activity, diet &amp; follow-up date
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={state.viewPlan}
                        onChange={(v) => updateLocal({ viewPlan: v })}
                        label={`View plan for ${g.caregiverName}`}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-[15px] font-semibold text-[#18343D]">View Tasks</p>
                        <p className="text-xs text-[#526570]">
                          Daily recovery steps and check-offs
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={state.viewTasks}
                        onChange={(v) => updateLocal({ viewTasks: v })}
                        label={`View tasks for ${g.caregiverName}`}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-[15px] font-semibold text-[#18343D]">Exclude Meds</p>
                        <p className="text-xs text-[#526570]">
                          Keep medication lists hidden from this caregiver
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={state.excludeMeds}
                        onChange={(v) => updateLocal({ excludeMeds: v })}
                        label={`Exclude medications for ${g.caregiverName}`}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="text-sm text-[#526570]">
                      <span className="font-semibold text-[#18343D]">Access expires:</span>{' '}
                      {g.expiresAt ? new Date(g.expiresAt).toLocaleDateString('en-GB') : 'Unlimited'}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => updateGrantMutation.mutate({ id: g.id, state })}
                        className="min-h-[42px] rounded-[8px] bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B5D56]"
                      >
                        Save access settings
                      </button>

                      <button
                        type="button"
                        onClick={() => revokeGrantMutation.mutate(g.id)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[8px] border border-[#E6ACB6] bg-[#FFF5F6] px-4 py-2 text-sm font-semibold text-[#9F2940] hover:bg-[#FCE7EB]"
                      >
                        <UserX className="h-4 w-4" aria-hidden="true" />
                        <span>Revoke Access</span>
                      </button>
                    </div>
                  </div>
                </section>
              );
            })
          )}
        </div>

        <aside className="space-y-5 lg:col-span-5">
          <div className="space-y-3 rounded-[12px] border border-[#DCE5E9] bg-[#EFF3F6] p-6">
            <Shield className="h-6 w-6 text-[#0F4C5C]" aria-hidden="true" />
            <h2 className="font-heading text-[20px] font-bold text-[#0F4C5C]">A clear boundary</h2>
            <p className="text-[14px] leading-relaxed text-[#526570]">
              Caregivers never share your password. Revoking access immediately blocks episode
              viewing, medication boundaries take effect on the server, and all access automatically
              ends when your care episode closes.
            </p>
          </div>

          <section className="space-y-4 rounded-[12px] border border-[#DCE5E9] bg-white p-6">
            <h2 className="font-heading text-[18px] font-bold text-[#0F4C5C]">
              Your DPDP Data Consent Ledger
            </h2>
            <div className="space-y-3.5">
              {CONSENT_LABELS.map((item) => {
                const latest = consents.find((c) => c.purpose === item.purpose);
                const granted = Boolean(latest?.granted);
                return (
                  <div key={item.purpose} className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-semibold text-[#0F4C5C]">{item.title}</p>
                      <p className="text-xs text-[#526570]">{item.desc}</p>
                    </div>
                    <ToggleSwitch
                      checked={granted}
                      onChange={(next) =>
                        toggleConsentMutation.mutate({ purpose: item.purpose, granted: next })
                      }
                      label={item.title}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </div>

      {/* Invite Caregiver Modal matching Figma `78:1348` */}
      {inviteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Invite caregiver"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="w-full max-w-[520px] space-y-5 rounded-[16px] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-[22px] font-bold text-[#0F4C5C]">
                Invite caregiver
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setInviteModalOpen(false)}
                className="rounded-lg p-1.5 text-[#526570] hover:bg-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#0F172A]">Full name</span>
                <input
                  required
                  value={caregiverName}
                  onChange={(e) => setCaregiverName(e.target.value)}
                  placeholder="e.g. Jamie Morgan"
                  className="h-11 w-full rounded-[10px] border border-[#A2B3C0] px-3 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#0F172A]">Email or mobile number</span>
                <input
                  required
                  value={caregiverContact}
                  onChange={(e) => setCaregiverContact(e.target.value)}
                  placeholder="jamie@example.com or +91..."
                  className="h-11 w-full rounded-[10px] border border-[#A2B3C0] px-3 text-sm"
                />
              </label>

              <div className="space-y-2.5 rounded-[10px] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#18343D]">View Plan</span>
                  <ToggleSwitch
                    checked={newGrantScopes.viewPlan}
                    onChange={(v) => setNewGrantScopes((p) => ({ ...p, viewPlan: v }))}
                    label="New caregiver view plan"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#18343D]">View Tasks</span>
                  <ToggleSwitch
                    checked={newGrantScopes.viewTasks}
                    onChange={(v) => setNewGrantScopes((p) => ({ ...p, viewTasks: v }))}
                    label="New caregiver view tasks"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#18343D]">Exclude Meds</span>
                  <ToggleSwitch
                    checked={newGrantScopes.excludeMeds}
                    onChange={(v) => setNewGrantScopes((p) => ({ ...p, excludeMeds: v }))}
                    label="New caregiver exclude medications"
                  />
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#0F172A]">Access expires in</span>
                <select
                  value={newGrantScopes.daysValid}
                  onChange={(e) =>
                    setNewGrantScopes((p) => ({ ...p, daysValid: Number(e.target.value) }))
                  }
                  className="h-11 w-full rounded-[10px] border border-[#A2B3C0] bg-white px-3 text-sm"
                >
                  <option value={7}>7 days</option>
                  <option value={14}>14 days</option>
                  <option value={30}>30 days</option>
                </select>
              </label>

              <button
                type="submit"
                disabled={inviteMutation.isPending}
                className="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0B5D56]"
              >
                {inviteMutation.isPending ? 'Sending...' : 'Send invitation'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
