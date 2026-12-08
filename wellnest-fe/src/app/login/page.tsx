'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';
import { PatientOtpAuthCard } from '@/components/auth/PatientOtpAuthCard';
import { StaffMfaAuthCard } from '@/components/auth/StaffMfaAuthCard';

function LoginPageContent() {
  const searchParams = useSearchParams();
  const initialStaff = searchParams.get('mode') === 'staff';
  const nextPath = searchParams.get('next') || '/patient';

  const [mode, setMode] = useState<'PATIENT' | 'STAFF'>(initialStaff ? 'STAFF' : 'PATIENT');

  useEffect(() => {
    setMode(searchParams.get('mode') === 'staff' ? 'STAFF' : 'PATIENT');
  }, [searchParams]);

  return mode === 'STAFF' ? (
    <AuthSplitShell
      eyebrow="HOSPITAL CLINICAL TEAMS"
      headlineLine1="Verified handoffs"
      headlineLine2="built for safety."
      subtitle="Facility-scoped care plan authoring, medication reconciliation, and immutable clinical snapshots."
      highlights={['MFA enforced', 'Facility isolation']}
      topAction={{
        label: 'Patient & caregiver sign-in',
        onClick: () => setMode('PATIENT'),
      }}
      footerExtraLink={{ label: 'Request a pilot', href: '/pilot-request' }}
      backToLanding
    >
      <StaffMfaAuthCard />
    </AuthSplitShell>
  ) : (
    <AuthSplitShell
      eyebrow="PATIENTS & CAREGIVERS"
      headlineLine1="Care continues"
      headlineLine2="after discharge."
      subtitle="A private space to track your personal routines, view your clinician-approved care plan, and invite caregivers you choose."
      highlights={['Personal routines & reminders', 'Verified hospital invites']}
      topAction={{
        label: 'Staff sign-in',
        onClick: () => setMode('STAFF'),
      }}
      backToLanding
    >
      <PatientOtpAuthCard nextPath={nextPath} />
    </AuthSplitShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC] p-10 text-sm text-[#475569]">Loading Wellnest access...</div>}>
      <LoginPageContent />
    </Suspense>
  );
}
