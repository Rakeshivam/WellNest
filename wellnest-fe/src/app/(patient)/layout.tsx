import type { ReactNode } from 'react';
import { EmergencyNoticeBanner } from '@/components/ui/EmergencyNoticeBanner';

export const dynamic = 'force-dynamic';

export default function PatientLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <span className="text-base font-bold text-[#0F4C5C]">Wellnest • Patient Portal</span>
          <span className="text-xs text-slate-500">Clinical record source: Treating Facility</span>
        </div>
      </header>
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
        <EmergencyNoticeBanner />
        {children}
      </div>
    </div>
  );
}
