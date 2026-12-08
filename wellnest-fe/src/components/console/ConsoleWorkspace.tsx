'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { wellnestApi } from '@/lib/api-client';
import { AdminGovernanceWorkspace } from './AdminGovernanceWorkspace';
import { ConsoleShell } from './ConsoleShell';
import { DischargeWorkQueue } from './DischargeWorkQueue';
import { MedReconWorkspace } from './MedReconWorkspace';
import { PlanEditorWorkspace } from './PlanEditorWorkspace';
import { QuestionEscalationWorkspace } from './QuestionEscalationWorkspace';
import type { ConsoleTab } from './console-types';

export function ConsoleWorkspace({ initialTab = 'QUEUE' }: { readonly initialTab?: ConsoleTab }) {
  const { session, isReady, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<ConsoleTab>(initialTab);
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string | null>(null);
  const [openDiffOnEditorMount, setOpenDiffOnEditorMount] = useState(false);

  const isStaff = Boolean(session && session.actor.kind === 'STAFF');

  const directoryQuery = useQuery({
    queryKey: ['clinician-directory'],
    enabled: isStaff,
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/clinician/directory');
      if (error || !data) throw new Error('Could not load facility directory.');
      return data;
    },
  });

  const episodesQuery = useQuery({
    queryKey: ['clinician-episodes'],
    enabled: isStaff,
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/clinician/episodes');
      if (error || !data) throw new Error('Could not load facility discharge queue.');
      return data.episodes;
    },
  });

  const questionsQuery = useQuery({
    queryKey: ['clinician-questions'],
    enabled: isStaff,
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/clinician/questions');
      if (error || !data) throw new Error('Could not load escalation questions.');
      return data.questions;
    },
  });

  const episodes = episodesQuery.data ?? [];
  const questions = questionsQuery.data ?? [];

  useEffect(() => {
    if (episodes.length > 0 && !selectedEpisodeId) {
      const firstVerified = episodes.find((e) => e.identityVerificationState === 'VERIFIED');
      setSelectedEpisodeId((firstVerified ?? episodes[0])!.episodeId);
    }
  }, [episodes, selectedEpisodeId]);

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f1f5f9] text-sm text-[#64748b]">
        Loading clinical governance console...
      </div>
    );
  }

  if (!isStaff || !session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f1f5f9] px-4">
        <div className="w-full max-w-md rounded-[9px] border border-[#e2e8f0] bg-white p-7 shadow-sm">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#f0fdfa] text-[#0f766e]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-heading text-2xl font-semibold text-[#0f172a]">
            Hospital Staff MFA Required
          </h1>
          <p className="mt-2 text-sm text-[#475569]">
            Clinician transitions of care, medication reconciliation, and admin audit governance
            require facility-scoped authentication with TOTP MFA.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/login?mode=staff"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] bg-[#0f766e] px-5 text-sm font-semibold text-white hover:bg-[#0d625b]"
            >
              Sign In via Staff MFA
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[#e2e8f0] bg-white px-4 text-sm font-medium text-[#475569] hover:text-[#0f172a]"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const facilityName = directoryQuery.data?.facility.name ?? session.actor.facilityName ?? 'Northstar Medical';
  const openQuestionsCount = questions.filter(
    (q) => q.status !== 'RESPONDED' && q.status !== 'CLOSED',
  ).length;
  const selectedEpisode = episodes.find((e) => e.episodeId === selectedEpisodeId) ?? null;

  return (
    <ConsoleShell
      activeTab={activeTab}
      onSelectTab={(tab) => setActiveTab(tab)}
      openQuestionsCount={openQuestionsCount}
      facilityName={facilityName}
      session={session}
      onLogout={logout}
      operationalHealthy={!episodesQuery.isError && !questionsQuery.isError}
    >
      {activeTab === 'QUEUE' && (
        <DischargeWorkQueue
          episodes={episodes}
          facilityName={facilityName}
          currentStaffId={session.actor.id}
          selectedEpisodeId={selectedEpisodeId}
          onSelectEpisode={(id) => setSelectedEpisodeId(id)}
          onOpenPlanEditor={(episodeId, openDiffModal) => {
            setSelectedEpisodeId(episodeId);
            setOpenDiffOnEditorMount(Boolean(openDiffModal));
            setActiveTab('EDITOR');
          }}
        />
      )}

      {activeTab === 'EDITOR' && (
        <PlanEditorWorkspace
          episode={selectedEpisode}
          facilityName={facilityName}
          staffRole={session.actor.staffRole ?? 'CLINICIAN'}
          initialDiffOpen={openDiffOnEditorMount}
          onDiffOpenedConsumed={() => setOpenDiffOnEditorMount(false)}
          onGoToWorkQueue={() => setActiveTab('QUEUE')}
          onGoToMedRecon={() => setActiveTab('MEDS')}
        />
      )}

      {activeTab === 'MEDS' && (
        <MedReconWorkspace
          episode={selectedEpisode}
          staffName={session.actor.fullName}
          staffRole={session.actor.staffRole ?? 'PHARMACIST'}
          onGoToWorkQueue={() => setActiveTab('QUEUE')}
          onViewSourceRecord={() => setActiveTab('EDITOR')}
        />
      )}

      {activeTab === 'QUESTIONS' && (
        <QuestionEscalationWorkspace
          questions={questions}
          directory={directoryQuery.data ?? null}
          currentStaffId={session.actor.id}
        />
      )}

      {activeTab === 'GOVERNANCE' && (
        <AdminGovernanceWorkspace
          episodes={episodes}
          currentStaffName={session.actor.fullName}
          currentStaffRole={session.actor.staffRole ?? 'CLINICIAN'}
        />
      )}
    </ConsoleShell>
  );
}
