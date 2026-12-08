import type { ReactNode } from 'react';

export const dynamic = 'force-dynamic';

export default function PatientLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-[#F8FAFC]">{children}</div>;
}
