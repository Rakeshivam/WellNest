'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { CaregiverAccessWorkspace } from '@/components/patient/CaregiverAccessWorkspace';
import { HospitalPlansWorkspace } from '@/components/patient/HospitalPlansWorkspace';
import { PersonalRoutineWorkspace } from '@/components/patient/PersonalRoutineWorkspace';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';

type PortalTab = 'PERSONAL' | 'HOSPITAL' | 'CAREGIVERS';

export default function PatientWorkspacePage() {
  const { session, isReady, logout } = useAuth();
  const [tab, setTab] = useState<PortalTab>('PERSONAL');

  if (!isReady) {
    return <p className="text-sm text-slate-500">Loading Wellnest session...</p>;
  }

  if (!session || session.actor.kind === 'STAFF') {
    return (
      <Card className="space-y-4">
        <CardTitle>Sign in or Create Your Personal Account</CardTitle>
        <p className="text-sm text-slate-600">
          Create a personal Wellnest account to save your daily care routine &amp; medicine
          reminders, or sign in to accept a hospital discharge invite.
        </p>
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#0F4C5C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B3A47]"
        >
          Go to Sign Up / Login
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Signed in as
          </p>
          <p className="text-base font-bold text-slate-900">{session.actor.fullName}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'PERSONAL', label: 'My Personal Routine' },
              { id: 'HOSPITAL', label: 'Hospital Plans & Consent' },
              { id: 'CAREGIVERS', label: 'Caregiver Access' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-[#0F4C5C] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}

          <Button
            variant="outline"
            onClick={() => void logout()}
            className="min-h-[40px] gap-1.5 px-3 py-2 text-xs"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </div>

      {tab === 'PERSONAL' && <PersonalRoutineWorkspace />}
      {tab === 'HOSPITAL' && <HospitalPlansWorkspace />}
      {tab === 'CAREGIVERS' && <CaregiverAccessWorkspace />}
    </div>
  );
}
