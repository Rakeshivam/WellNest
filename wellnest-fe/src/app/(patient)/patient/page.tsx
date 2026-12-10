'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CaregiverAccessTab } from '@/components/patient/CaregiverAccessTab';
import { CarePlanTab } from '@/components/patient/CarePlanTab';
import { HomeOverviewTab } from '@/components/patient/HomeOverviewTab';
import { MedicationsTab } from '@/components/patient/MedicationsTab';
import {
  PatientPortalShell,
  type EpisodeOption,
  type PatientPortalTabId,
} from '@/components/patient/PatientPortalShell';
import { TasksFollowUpsTab } from '@/components/patient/TasksFollowUpsTab';
import { useAuth } from '@/components/providers/AuthProvider';
import { useMyEpisodesQuery, useSharedEpisodesQuery } from '@/lib/patient-portal-queries';

export default function PatientPortalPage() {
  const { session, isReady, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<PatientPortalTabId>('HOME');
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string | null>(null);

  const isPatientUser = Boolean(session && session.actor.kind !== 'STAFF');
  const myEpisodesQuery = useMyEpisodesQuery(isPatientUser);
  const sharedEpisodesQuery = useSharedEpisodesQuery(isPatientUser);

  const episodes = useMemo<EpisodeOption[]>(() => {
    const owned = (myEpisodesQuery.data ?? []).map((e) => ({
      episodeId: e.episodeId,
      label: `${e.facilityName} · ${e.pathway}`,
      badge: 'Patient',
      emergencyPhone: e.emergencyPhone,
    }));
    const shared = (sharedEpisodesQuery.data ?? []).map((e) => ({
      episodeId: e.episodeId,
      label: `${e.facilityName} · ${e.pathway}`,
      badge: 'Caregiver',
      emergencyPhone: e.emergencyPhone,
    }));

    const seen = new Set<string>();
    const combined: EpisodeOption[] = [];
    for (const item of [...owned, ...shared]) {
      if (!seen.has(item.episodeId)) {
        seen.add(item.episodeId);
        combined.push(item);
      }
    }
    return combined;
  }, [myEpisodesQuery.data, sharedEpisodesQuery.data]);

  useEffect(() => {
    if (episodes.length > 0 && !selectedEpisodeId) {
      setSelectedEpisodeId(episodes[0]!.episodeId);
    }
  }, [episodes, selectedEpisodeId]);

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#526570]">
        Loading Wellnest portal...
      </div>
    );
  }

  if (!isPatientUser || !session) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-5 py-12">
        <div className="space-y-4 rounded-[16px] border border-[#DCE5E9] bg-white p-7 shadow-xs">
          <h1 className="font-heading text-2xl font-bold text-[#0F4C5C]">
            Sign in to access your Wellnest portal
          </h1>
          <p className="text-sm text-[#526570]">
            Manage your personal recovery routines &amp; medication reminders, or link your
            hospital discharge invite code.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0B5D56]"
            >
              Patient &amp; Caregiver Sign In
            </Link>
            <Link
              href="/invite"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#71868F] bg-white px-5 text-sm font-semibold text-[#0F4C5C]"
            >
              Have a Clinic Invite?
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#DCE5E9] bg-[#F8FAFC] px-4 text-sm font-medium text-[#526570] hover:text-[#0F4C5C]"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const firstName = session.actor.fullName.split(' ')[0] || 'there';
  const emergencyPhone =
    myEpisodesQuery.data?.find((e) => e.episodeId === selectedEpisodeId)?.emergencyPhone ??
    sharedEpisodesQuery.data?.find((e) => e.episodeId === selectedEpisodeId)?.emergencyPhone ??
    '108';

  return (
    <PatientPortalShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      actorName={session.actor.fullName}
      emergencyPhone={emergencyPhone}
      episodes={episodes}
      selectedEpisodeId={selectedEpisodeId}
      onSelectEpisode={setSelectedEpisodeId}
      onLogout={logout}
    >
      {activeTab === 'HOME' && (
        <HomeOverviewTab
          firstName={firstName}
          selectedEpisodeId={selectedEpisodeId}
          onNavigateTab={setActiveTab}
        />
      )}
      {activeTab === 'CARE_PLAN' && <CarePlanTab selectedEpisodeId={selectedEpisodeId} />}
      {activeTab === 'MEDICATIONS' && <MedicationsTab selectedEpisodeId={selectedEpisodeId} />}
      {activeTab === 'TASKS' && <TasksFollowUpsTab selectedEpisodeId={selectedEpisodeId} />}
      {activeTab === 'CAREGIVERS' && <CaregiverAccessTab />}
    </PatientPortalShell>
  );
}
