'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronDown, Home, LogOut, ShieldCheck, Terminal } from 'lucide-react';
import type { StoredAuthSession } from '@/lib/auth-session';
import { formatStaffRoleLabel, type ConsoleTab } from './console-types';

interface ConsoleShellProps {
  readonly activeTab: ConsoleTab;
  readonly onSelectTab: (tab: ConsoleTab) => void;
  readonly openQuestionsCount: number;
  readonly facilityName: string;
  readonly session: StoredAuthSession;
  readonly onLogout: () => Promise<void>;
  readonly operationalHealthy?: boolean;
  readonly children: ReactNode;
}

const NAV_ITEMS: readonly { id: ConsoleTab; label: string }[] = [
  { id: 'QUEUE', label: 'Work queue' },
  { id: 'EDITOR', label: 'Plan editor' },
  { id: 'MEDS', label: 'Medication reconciliation' },
  { id: 'QUESTIONS', label: 'Questions' },
  { id: 'GOVERNANCE', label: 'Governance' },
];

export function ConsoleShell({
  activeTab,
  onSelectTab,
  openQuestionsCount,
  facilityName,
  session,
  onLogout,
  operationalHealthy = true,
  children,
}: ConsoleShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const now = new Date();
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const footerStamp = `${String(now.getUTCDate()).padStart(2, '0')} ${months[now.getUTCMonth()] ?? 'DEC'} ${now.getUTCFullYear()} · ${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')} UTC`;

  return (
    <div className="flex min-h-screen flex-col bg-[#f1f5f9] text-[#0f172a]">
      {/* Secure utility bar */}
      <header className="flex min-h-[72px] w-full flex-wrap items-center gap-4 bg-[#0f172a] px-4 py-3 text-white sm:px-8">
        <Link href="/" className="flex items-center gap-2 whitespace-nowrap focus:outline-none">
          <span className="text-[24px] font-bold leading-none text-[#5eead4]" aria-hidden="true">
            ✚
          </span>
          <span className="font-heading text-[22px] font-semibold tracking-tight text-white">
            Wellnest
          </span>
        </Link>

        <div className="rounded-[6px] bg-[#1e293b] px-2.5 py-1.5 text-[11px] font-medium tracking-[0.04em] text-[#cbd5e1] sm:text-[12px]">
          {`HOSPITAL FACILITY  /  ${facilityName.toUpperCase()}`}
        </div>

        <div className="relative ml-auto flex items-center gap-3">
          {session.actor.staffRole === 'SYSTEM_ADMIN' && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#2dd4bf]/40 bg-[#134e4a] px-3 py-1.5 text-[12px] font-semibold text-[#ccfbf1] transition-colors hover:bg-[#0f766e] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Super Admin (/admin)</span>
            </Link>
          )}
          <span className="hidden items-center gap-1.5 rounded-[6px] bg-[#134e4a] px-2.5 py-1.5 text-[12px] font-medium text-[#99f6e4] sm:inline-flex">
            ✓ Staff MFA Verified
          </span>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-[6px] px-2 py-1 text-[13px] font-medium text-[#e2e8f0] hover:bg-[#1e293b]"
            aria-expanded={menuOpen}
          >
            <span>
              {session.actor.fullName} · {formatStaffRoleLabel(session.actor.staffRole)}
            </span>
            <ChevronDown className="h-4 w-4 text-[#94a3b8]" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div className="absolute top-full right-0 z-30 mt-2 w-56 rounded-[8px] border border-[#e2e8f0] bg-white p-1.5 text-[#0f172a] shadow-lg">
              <div className="border-b border-[#e2e8f0] px-3 py-2">
                <p className="text-xs font-semibold text-[#0f172a]">{session.actor.fullName}</p>
                <p className="text-[11px] text-[#64748b]">
                  Role: {session.actor.staffRole ?? 'STAFF'} · Tenant RLS Active
                </p>
              </div>
              {session.actor.staffRole === 'SYSTEM_ADMIN' && (
                <Link
                  href="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center gap-2 rounded-[6px] px-3 py-2 text-left text-xs font-semibold text-[#0f766e] hover:bg-[#f0fdfa]"
                >
                  <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Platform Super-Admin (/admin)</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSelectTab('GOVERNANCE');
                }}
                className="flex w-full items-center gap-2 rounded-[6px] px-3 py-2 text-left text-xs font-medium text-[#334155] hover:bg-[#f0fdfa] hover:text-[#0f766e]"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Governance &amp; Audit</span>
              </button>
              <Link
                href="/"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-2 rounded-[6px] px-3 py-2 text-left text-xs font-medium text-[#334155] hover:bg-[#f8fafc] hover:text-[#0f172a]"
              >
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Wellnest landing (/)</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  void onLogout();
                }}
                className="flex w-full items-center gap-2 rounded-[6px] px-3 py-2 text-left text-xs font-medium text-[#be123c] hover:bg-[#fff1f2]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Primary navigation */}
      <nav
        aria-label="Clinical and admin console sections"
        className="flex min-h-[56px] w-full flex-wrap items-center gap-2 border-b border-[#e2e8f0] bg-white px-4 py-2 sm:gap-6 sm:px-8"
      >
        <div className="flex flex-wrap items-center gap-2 sm:gap-5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-[6px] px-2.5 py-2 text-[14px] transition-colors ${
                  isActive
                    ? 'bg-[#f0fdfa] font-semibold text-[#0f766e]'
                    : 'font-medium text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a]'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'QUESTIONS' && (
                  <span
                    className={`font-mono text-[12px] ${
                      isActive ? 'text-[#0f766e]' : 'text-[#64748b]'
                    }`}
                  >
                    {String(openQuestionsCount).padStart(2, '0')}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-1.5 text-[12px]">
          <span
            className={operationalHealthy ? 'text-[#0f766e]' : 'text-[#b45309]'}
            aria-hidden="true"
          >
            ●
          </span>
          <span className={operationalHealthy ? 'text-[#0f766e]' : 'text-[#b45309]'}>
            {operationalHealthy ? 'All systems operational' : 'Syncing clinical state'}
          </span>
        </div>
      </nav>

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
        {children}
      </main>

      {/* Security footer */}
      <footer className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-[#e2e8f0] bg-white px-4 py-3 text-[10px] text-[#64748b] sm:px-8">
        <p className="font-medium tracking-[0.03em]">
          {`${facilityName.toUpperCase()}  /  Authorized staff only · All access is audited`}
        </p>
        <p className="font-mono">{`${footerStamp}   |   TENANT RLS ACTIVE`}</p>
      </footer>
    </div>
  );
}
