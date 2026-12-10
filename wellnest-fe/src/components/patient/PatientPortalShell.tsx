'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  Bell,
  CheckSquare,
  ChevronDown,
  FileText,
  Home,
  Lock,
  LogOut,
  Pill,
  Users,
} from 'lucide-react';
import { EmergencyNoticeBanner } from '@/components/ui/EmergencyNoticeBanner';
import { cn } from '@/lib/cn';

export type PatientPortalTabId = 'HOME' | 'CARE_PLAN' | 'MEDICATIONS' | 'TASKS' | 'CAREGIVERS';

export interface EpisodeOption {
  readonly episodeId: string;
  readonly label: string;
  readonly badge: string;
  readonly emergencyPhone: string;
}

interface PatientPortalShellProps {
  activeTab: PatientPortalTabId;
  onSelectTab: (tab: PatientPortalTabId) => void;
  actorName: string;
  emergencyPhone?: string;
  episodes: readonly EpisodeOption[];
  selectedEpisodeId: string | null;
  onSelectEpisode: (episodeId: string) => void;
  onLogout: () => Promise<void>;
  children: ReactNode;
}

const PORTAL_TABS: {
  id: PatientPortalTabId;
  label: string;
  icon: typeof Home;
}[] = [
  { id: 'HOME', label: 'Home', icon: Home },
  { id: 'CARE_PLAN', label: 'Care plan', icon: FileText },
  { id: 'MEDICATIONS', label: 'Medications', icon: Pill },
  { id: 'TASKS', label: 'Tasks & follow-ups', icon: CheckSquare },
  { id: 'CAREGIVERS', label: 'Caregiver access', icon: Users },
];

export function PatientPortalShell({
  activeTab,
  onSelectTab,
  actorName,
  emergencyPhone = '108',
  episodes,
  selectedEpisodeId,
  onSelectEpisode,
  onLogout,
  children,
}: PatientPortalShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const currentTabMeta = PORTAL_TABS.find((t) => t.id === activeTab) ?? PORTAL_TABS[0]!;
  const CurrentTabIcon = currentTabMeta.icon;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EmergencyNoticeBanner facilityEmergencyNumber={emergencyPhone} />

      <header className="bg-white">
        <div className="mx-auto flex max-w-[1248px] flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
          <div className="flex items-center gap-5">
            <Link
              href="/"
              className="font-heading text-[28px] font-bold tracking-tight text-[#0F4C5C]"
            >
              wellnest
            </Link>
            <span className="hidden text-[12px] font-semibold tracking-wider text-[#526570] sm:inline">
              PATIENT &amp; CAREGIVER PORTAL
            </span>
          </div>

          <div className="flex items-center gap-3">
            {episodes.length > 0 && (
              <select
                aria-label="Select care episode"
                value={selectedEpisodeId ?? ''}
                onChange={(e) => onSelectEpisode(e.target.value)}
                className="max-w-[230px] rounded-[6px] border border-[#DCE5E9] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#526570]"
              >
                {episodes.map((ep) => (
                  <option key={ep.episodeId} value={ep.episodeId}>
                    {ep.label} ({ep.badge})
                  </option>
                ))}
              </select>
            )}

            <Link
              href="/invite"
              className="hidden rounded-[6px] bg-[#EDF7F5] px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-[#CCFBF1] sm:inline-block"
            >
              + Link Clinic Invite
            </Link>

            <button
              type="button"
              onClick={() => onSelectTab('TASKS')}
              aria-label="Reminders and notifications"
              className="rounded-lg p-2 text-[#526570] hover:bg-[#F8FAFC] hover:text-[#0F4C5C]"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg px-2 py-1 text-[15px] font-semibold text-[#18343D] hover:bg-[#F8FAFC]"
              >
                <span className="max-w-[140px] truncate">{actorName}</span>
                <ChevronDown className="h-4 w-4 text-[#526570]" aria-hidden="true" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 z-30 mt-2 w-52 rounded-[12px] border border-[#DCE5E9] bg-white p-1.5 shadow-lg">
                  <Link
                    href="/invite"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block rounded-lg px-3 py-2 text-xs font-semibold text-[#0F4C5C] hover:bg-[#EDF7F5]"
                  >
                    Accept clinic invite code
                  </Link>
                  <Link
                    href="/"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#526570] hover:bg-[#F8FAFC] hover:text-[#0F4C5C]"
                  >
                    <Home className="h-3.5 w-3.5" aria-hidden="true" />
                    Wellnest landing page
                  </Link>
                  <button
                    type="button"
                    onClick={() => void onLogout()}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#9F2940] hover:bg-[#FFF5F6]"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Desktop 5-tab bar matching Figma `wellnest_patient_web` */}
        <nav
          aria-label="Patient portal sections"
          className="hidden border-b border-[#DCE5E9] md:block"
        >
          <div className="mx-auto flex max-w-[1248px] items-center gap-8 px-8 lg:px-12">
            {PORTAL_TABS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-2.5 border-b-[3px] py-4 text-[15px] transition-colors',
                    isActive
                      ? 'border-[#0F766E] font-semibold text-[#0F766E]'
                      : 'border-transparent font-normal text-[#526570] hover:text-[#0F4C5C]',
                  )}
                >
                  <Icon className="h-[20px] w-[20px]" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Mobile section menu selector matching Figma `79:407` */}
        <div className="border-b border-[#DCE5E9] px-5 pb-3 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            className="flex h-[48px] w-full items-center justify-between rounded-[10px] border border-[#DCE5E9] bg-white px-3.5 text-sm font-semibold text-[#0F4C5C]"
          >
            <span className="flex items-center gap-2.5">
              <CurrentTabIcon className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
              <span>{currentTabMeta.label}</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs text-[#526570]">
              Menu
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>

          {mobileMenuOpen && (
            <div className="mt-2 space-y-1 rounded-[10px] border border-[#DCE5E9] bg-white p-1.5 shadow-sm">
              {PORTAL_TABS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-semibold',
                      isActive ? 'bg-[#EDF7F5] text-[#0F766E]' : 'text-[#526570]',
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1248px] flex-1 px-5 py-8 sm:px-8 lg:px-12">
        {children}
      </main>

      <footer className="border-t border-[#DCE5E9] bg-[#F8FAFC]">
        <div className="mx-auto flex max-w-[1248px] flex-wrap items-center justify-between gap-4 px-5 py-6 text-[12px] text-[#526570] sm:px-8 lg:px-12">
          <div className="space-y-1">
            <p>
              Clinical plans are confirmed only by your treating care team. Self-entered routines do
              not substitute for medical advice.
            </p>
            <p>
              Your receipt confirms you read a plan, not that a clinician reviewed new symptoms.
            </p>
          </div>
          <Link
            href="/#clinical-safety"
            className="inline-flex items-center gap-2 font-semibold text-[#526570] hover:text-[#0F4C5C]"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>Privacy &amp; access help</span>
          </Link>
        </div>
      </footer>
    </div>
  );
}
