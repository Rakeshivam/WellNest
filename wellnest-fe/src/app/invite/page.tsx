'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';
import { InviteIdentityCard } from '@/components/auth/InviteIdentityCard';

function InvitePageContent() {
  const searchParams = useSearchParams();
  const code = searchParams.get('code') ?? '';

  return (
    <AuthSplitShell
      eyebrow="HOSPITAL DISCHARGE INVITE"
      headlineLine1="A clear start"
      headlineLine2="to your care."
      subtitle="Know who invited you, verify it’s you, and choose how your information is used."
      highlights={['Verified care team', 'Your choices']}
      topAction={{ label: 'Staff sign-in', href: '/login?mode=staff' }}
      backToLanding
    >
      <InviteIdentityCard initialCode={code} />
    </AuthSplitShell>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC] p-10 text-sm text-[#475569]">Loading invitation...</div>}>
      <InvitePageContent />
    </Suspense>
  );
}
