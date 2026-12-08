import { AuthSplitShell } from '@/components/auth/AuthSplitShell';
import { PilotRequestCard } from '@/components/auth/PilotRequestCard';

export default function PilotRequestPage() {
  return (
    <AuthSplitShell
      eyebrow="HOSPITAL PARTNERS"
      headlineLine1="A better handoff"
      headlineLine2="starts here."
      subtitle="Explore how Wellnest can support your team’s post-discharge pathway with clinician sign-off and patient-controlled access."
      highlights={['Clinical safety', 'Discharge coordination']}
      topAction={{ label: 'Patient & caregiver sign-in', href: '/login' }}
      backToLanding
    >
      <PilotRequestCard />
    </AuthSplitShell>
  );
}
