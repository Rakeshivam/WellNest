import type { ReactNode } from 'react';

export const dynamic = 'force-dynamic';

export default function ClinicianLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
