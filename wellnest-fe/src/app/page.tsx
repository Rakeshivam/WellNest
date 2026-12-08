import Link from 'next/link';
import { Card, CardTitle } from '@/components/ui/Card';
import { EmergencyNoticeBanner } from '@/components/ui/EmergencyNoticeBanner';
import { VerificationStatusBadge } from '@/components/ui/VerificationStatusBadge';

export default function HomePage() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0F766E]">
            Wellnest Care Transition &amp; Routine Platform
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Clear care plans &amp; timely medicine reminders at home
          </h1>
          <p className="max-w-2xl text-base text-slate-600">
            Create your own personal care routine &amp; medicine reminders, or link clinician-verified
            hospital discharge instructions with scoped caregiver coordination.
          </p>
        </div>

        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#0F4C5C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B3A47]"
        >
          Sign Up / Login
        </Link>
      </header>

      <EmergencyNoticeBanner />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <CardTitle>Personal Routine &amp; Patient Portal</CardTitle>
            <p className="text-sm text-slate-600">
              Self-register to track personal medicines &amp; reminders, link hospital discharge
              invites, and control caregiver permissions.
            </p>
          </div>
          <Link
            href="/patient"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#0F4C5C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B3A47]"
          >
            Open Patient Portal
          </Link>
        </Card>

        <Card className="flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <CardTitle>Clinician &amp; Pharmacist Console</CardTitle>
            <p className="text-sm text-slate-600">
              Staff MFA login to issue verified discharge invitations, reconcile medications, and
              publish immutable care-plan versions.
            </p>
          </div>
          <Link
            href="/clinician"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
          >
            Open Clinician Console
          </Link>
        </Card>

        <Card className="flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <CardTitle>Facility &amp; Safety Admin</CardTitle>
            <p className="text-sm text-slate-600">
              Configure facility teams, approved templates, escalation routing, and review the
              append-only audit ledger.
            </p>
          </div>
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
          >
            Open Admin Console
          </Link>
        </Card>
      </div>

      <Card className="space-y-3">
        <CardTitle>Dual-Mode Provenance Badges</CardTitle>
        <div className="flex flex-wrap gap-2">
          <VerificationStatusBadge state="SELF_ENTERED" />
          <VerificationStatusBadge state="CLINICIAN_CONFIRMED" />
          <VerificationStatusBadge state="STAFF_REVIEWED" />
          <VerificationStatusBadge state="IMPORTED_UNVERIFIED" />
          <VerificationStatusBadge state="DISCREPANCY_FLAGGED" />
          <VerificationStatusBadge state="PATIENT_ACKNOWLEDGED" />
        </div>
      </Card>
    </main>
  );
}
