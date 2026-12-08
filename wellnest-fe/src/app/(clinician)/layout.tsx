import type { ReactNode } from 'react';

export const dynamic = 'force-dynamic';

export default function ClinicianLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-[#0F172A] px-6 py-3 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <span className="text-sm font-bold tracking-wide">
            Wellnest • Clinician &amp; Pharmacist Console
          </span>
          <span className="rounded bg-teal-900/60 px-2.5 py-1 text-xs font-medium text-teal-200">
            Staff MFA &amp; Facility Scope Enforced
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">{children}</main>
    </div>
  );
}
