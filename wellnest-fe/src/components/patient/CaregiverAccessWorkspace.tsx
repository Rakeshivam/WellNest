'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus, UserX } from 'lucide-react';
import { CAREGIVER_SCOPES, type CaregiverScope } from '@wellnest/validation';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { wellnestApi } from '@/lib/api-client';

const SCOPE_LABELS: Record<CaregiverScope, string> = {
  VIEW_PLAN: 'View care plan',
  VIEW_MEDICATIONS: 'View medications',
  VIEW_TASKS: 'View tasks',
  COMPLETE_PATIENT_TASKS: 'Mark tasks complete',
  SUBMIT_QUESTIONS: 'Submit questions',
  VIEW_APPOINTMENTS: 'View appointments',
};

export function CaregiverAccessWorkspace() {
  const queryClient = useQueryClient();
  const [caregiverName, setCaregiverName] = useState('');
  const [caregiverContact, setCaregiverContact] = useState('');
  const [scopes, setScopes] = useState<CaregiverScope[]>(['VIEW_PLAN', 'VIEW_TASKS']);
  const [daysValid, setDaysValid] = useState(14);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const grantsQuery = useQuery({
    queryKey: ['caregiver-grants'],
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/caregivers/grants');
      if (error || !data) throw new Error('Could not load caregiver grants.');
      return data.grants;
    },
  });

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const expiresAt = new Date(Date.now() + daysValid * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await wellnestApi.POST('/v1/caregivers/invitations', {
        body: {
          caregiverName,
          caregiverPhoneOrEmail: caregiverContact,
          scopes,
          expiresAt,
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Could not invite caregiver.');
      }
      return data;
    },
    onSuccess: () => {
      setCaregiverName('');
      setCaregiverContact('');
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['caregiver-grants'] });
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await wellnestApi.DELETE('/v1/caregivers/grants/{id}', {
        params: { path: { id } },
      });
      if (error) throw new Error('Failed to revoke access.');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['caregiver-grants'] }),
  });

  function toggleScope(scope: CaregiverScope) {
    setScopes((prev) =>
      prev.includes(scope)
        ? prev.length > 1
          ? prev.filter((s) => s !== scope)
          : prev
        : [...prev, scope],
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    inviteMutation.mutate();
  }

  const grants = grantsQuery.data ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-4">
        <CardTitle className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-[#0F4C5C]" />
          Invite a Family Caregiver
        </CardTitle>
        <p className="text-xs text-slate-600">
          Caregivers never automatically see everything. Choose exact permissions and an expiry date;
          you can revoke access in one click anytime.
        </p>

        {errorMsg && (
          <div role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-900">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Caregiver Full Name</span>
            <input
              required
              value={caregiverName}
              onChange={(e) => setCaregiverName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Caregiver Phone or Email</span>
            <input
              required
              value={caregiverContact}
              onChange={(e) => setCaregiverContact(e.target.value)}
              placeholder="priya@example.com or +91..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Permitted Scopes</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {CAREGIVER_SCOPES.map((s) => (
                <label
                  key={s}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={scopes.includes(s)}
                    onChange={() => toggleScope(s)}
                  />
                  <span>{SCOPE_LABELS[s]}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Access Duration (Days)</span>
            <select
              value={daysValid}
              onChange={(e) => setDaysValid(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value={7}>7 days</option>
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
            </select>
          </label>

          <Button type="submit" disabled={inviteMutation.isPending} className="w-full">
            {inviteMutation.isPending ? 'Granting...' : 'Grant Scoped Caregiver Access'}
          </Button>
        </form>
      </Card>

      <Card className="space-y-4">
        <CardTitle>Caregiver Access Ledger ({grants.length})</CardTitle>

        {grants.length === 0 ? (
          <p className="text-sm text-slate-500">No caregivers authorized yet.</p>
        ) : (
          <div className="space-y-3">
            {grants.map((g) => (
              <div key={g.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{g.caregiverName}</h3>
                    <p className="text-xs text-slate-500">{g.caregiverContact}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      g.active ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {g.active ? 'Active' : 'Revoked / Expired'}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {g.scopes.map((s) => (
                    <span
                      key={s}
                      className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {s}
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Expires:{' '}
                    {g.expiresAt ? new Date(g.expiresAt).toLocaleDateString() : 'Never'}
                  </span>
                  {g.active && (
                    <Button
                      variant="danger"
                      onClick={() => revokeMutation.mutate(g.id)}
                      className="min-h-[34px] gap-1 px-3 py-1 text-xs"
                    >
                      <UserX className="h-3.5 w-3.5" />
                      Revoke Access
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
