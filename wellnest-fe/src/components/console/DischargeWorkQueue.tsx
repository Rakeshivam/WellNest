'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, X } from 'lucide-react';
import { wellnestApi } from '@/lib/api-client';
import {
  formatSlaCountdown,
  formatUtcDateShort,
  type ConsoleEpisodeItem,
} from './console-types';

interface DischargeWorkQueueProps {
  readonly episodes: readonly ConsoleEpisodeItem[];
  readonly facilityName: string;
  readonly currentStaffId: string;
  readonly selectedEpisodeId: string | null;
  readonly onSelectEpisode: (episodeId: string) => void;
  readonly onOpenPlanEditor: (episodeId: string, openDiffModal?: boolean) => void;
}

const PLAN_BADGE_STYLE: Record<string, string> = {
  CLINICIAN_CONFIRMED: 'bg-[#ccfbf1] text-[#0f766e]',
  STAFF_REVIEWED: 'bg-[#dbeafe] text-[#1d4ed8]',
  IMPORTED_UNVERIFIED: 'bg-[#f1f5f9] text-[#475569]',
};

const PLAN_BADGE_LABEL: Record<string, string> = {
  CLINICIAN_CONFIRMED: 'Clinician Confirmed',
  STAFF_REVIEWED: 'Staff Reviewed',
  IMPORTED_UNVERIFIED: 'Imported Unverified',
};

export function DischargeWorkQueue({
  episodes,
  facilityName,
  currentStaffId,
  selectedEpisodeId,
  onSelectEpisode,
  onOpenPlanEditor,
}: DischargeWorkQueueProps) {
  const queryClient = useQueryClient();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [filterMode, setFilterMode] = useState<'ALL' | 'MINE'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'DESC' | 'ASC'>('DESC');
  const [page, setPage] = useState(1);

  // Import discharge modal state
  const [importOpen, setImportOpen] = useState(false);
  const [externalPatientRef, setExternalPatientRef] = useState('WN-049102');
  const [encounterRef, setEncounterRef] = useState('ENC-2026-2090');
  const [pathway, setPathway] = useState('Home · Cardiology');
  const [verificationDob, setVerificationDob] = useState('1976-08-19');
  const [sourceSummaryText, setSourceSummaryText] = useState(
    'DISCHARGE SUMMARY\n[p2 · R04] ACTIVITY & SELF-MONITORING: Weigh daily each morning before breakfast.\n[p2 · R05] RETURN PRECAUTIONS: Call 108 for chest pain or shortness of breath.',
  );
  const [issuedBanner, setIssuedBanner] = useState<string | null>(null);

  // Identity confirmation safety gate modal state
  const [gateEpisode, setGateEpisode] = useState<ConsoleEpisodeItem | null>(null);
  const [gateIdentifier, setGateIdentifier] = useState('');
  const [gateDob, setGateDob] = useState('');
  const [gateError, setGateError] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setGateEpisode(null);
        setImportOpen(false);
      }
    }
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  const createEpisodeMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await wellnestApi.POST('/v1/clinician/episodes', {
        body: {
          externalPatientRef: externalPatientRef.trim(),
          encounterRef: encounterRef.trim(),
          pathway: pathway.trim(),
          verificationDob,
          issueInvite: true,
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Could not import discharge.');
      }

      if (sourceSummaryText.trim().length >= 5) {
        await wellnestApi.POST('/v1/clinician/episodes/{id}/documents', {
          params: { path: { id: data.episodeId } },
          body: {
            title: `Discharge_${data.encounterRef}.pdf`,
            mimeType: 'application/pdf',
            contentText: sourceSummaryText.trim(),
          },
        });
      }

      return data;
    },
    onSuccess: (created) => {
      setImportOpen(false);
      onSelectEpisode(created.episodeId);
      setIssuedBanner(
        `Imported ${created.encounterRef}${created.inviteCode ? ` · Patient Invite Code: ${created.inviteCode} (DOB: ${verificationDob})` : ''}`,
      );
      void queryClient.invalidateQueries({ queryKey: ['clinician-episodes'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
  });

  const confirmGateMutation = useMutation({
    mutationFn: async (ep: ConsoleEpisodeItem) => {
      const { data, error } = await wellnestApi.POST('/v1/clinician/episodes/{id}/verify-identity', {
        params: { path: { id: ep.episodeId } },
        body: {
          confirmedIdentifier: gateIdentifier.trim(),
          ...(gateDob.trim() ? { verificationDob: gateDob.trim() } : {}),
        },
      });
      if (error || !data) {
        throw new Error(
          (error as { message?: string })?.message ?? 'Identifier verification failed.',
        );
      }
      return { ep, data };
    },
    onSuccess: ({ ep }) => {
      setGateError(null);
      setGateEpisode(null);
      setGateIdentifier('');
      setGateDob('');
      onSelectEpisode(ep.episodeId);
      void queryClient.invalidateQueries({ queryKey: ['clinician-episodes'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
      onOpenPlanEditor(ep.episodeId, false);
    },
    onError: (err: Error) => {
      setGateError(err.message);
    },
  });

  // Live queue metrics
  const pendingVerificationCount = episodes.filter(
    (e) => e.identityVerificationState !== 'VERIFIED',
  ).length;
  const importedLastHourCount = episodes.filter(
    (e) => nowMs - new Date(e.startedAt).getTime() <= 60 * 60 * 1000,
  ).length;
  const unresolvedQuestionsTotal = episodes.reduce((acc, e) => acc + e.openQuestionsCount, 0);
  const dueDates = episodes
    .map((e) => e.earliestQuestionDueAt)
    .filter((d): d is string => Boolean(d))
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  const nextSla = dueDates[0] ? formatSlaCountdown(dueDates[0], nowMs) : null;
  const acknowledgedCount = episodes.filter((e) => Boolean(e.acknowledgementStatus)).length;
  const ackRate =
    episodes.length > 0 ? Math.round((acknowledgedCount / episodes.length) * 100) : 0;

  const needsMyReviewCount = episodes.filter(
    (e) => e.assignedStaffId === currentStaffId || e.latestDraftPendingPublish,
  ).length;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = episodes
    .filter((ep) => {
      if (filterMode === 'MINE') {
        const matchesMine = ep.assignedStaffId === currentStaffId || ep.latestDraftPendingPublish;
        if (!matchesMine) return false;
      }
      if (!normalizedQuery) return true;
      return (
        ep.externalPatientRef.toLowerCase().includes(normalizedQuery) ||
        ep.encounterRef.toLowerCase().includes(normalizedQuery) ||
        ep.pathway.toLowerCase().includes(normalizedQuery) ||
        (ep.assignedStaffName ?? '').toLowerCase().includes(normalizedQuery)
      );
    })
    .slice()
    .sort((a, b) => {
      const diff = new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime();
      return sortOrder === 'ASC' ? diff : -diff;
    });

  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  function handleImportSubmit(e: FormEvent) {
    e.preventDefault();
    createEpisodeMutation.mutate();
  }

  function handleGateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!gateEpisode) return;
    setGateError(null);
    confirmGateMutation.mutate(gateEpisode);
  }

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold tracking-[0.06em] text-[#64748b]">
            {`WORKSPACE  /  TRANSITIONS OF CARE`}
          </p>
          <h1 className="font-heading text-[28px] font-semibold leading-tight text-[#0f172a]">
            Discharge work queue
          </h1>
          <p className="text-[14px] text-[#64748b]">
            Every safe transition starts with a verified identity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="inline-flex min-h-[43px] items-center gap-2 rounded-[7px] bg-[#0f766e] px-3.5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#0d625b]"
        >
          <span>+ Import discharge</span>
        </button>
      </div>

      {issuedBanner && (
        <div className="flex items-center justify-between gap-3 rounded-[8px] border border-[#99d4cb] bg-[#f0fdfa] px-4 py-3 text-xs font-medium text-[#0f766e]">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {issuedBanner}
          </span>
          <button
            type="button"
            onClick={() => setIssuedBanner(null)}
            className="text-[#64748b] hover:text-[#0f172a]"
            aria-label="Dismiss banner"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Queue indicators */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex items-center gap-4 rounded-[9px] border border-[#e2e8f0] bg-white p-5">
          <span className="font-heading text-[30px] font-semibold leading-none text-[#0f766e]">
            {String(pendingVerificationCount).padStart(2, '0')}
          </span>
          <div className="space-y-0.5">
            <p className="text-[13px] font-semibold text-[#0f172a]">Pending verification</p>
            <p className="text-[11px] text-[#64748b]">
              {importedLastHourCount} imported in the last hour
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-[9px] border border-[#e2e8f0] bg-white p-5">
          <span className="font-heading text-[30px] font-semibold leading-none text-[#b45309]">
            {String(unresolvedQuestionsTotal).padStart(2, '0')}
          </span>
          <div className="space-y-0.5">
            <p className="text-[13px] font-semibold text-[#0f172a]">Unresolved questions</p>
            <p className="font-mono text-[11px] text-[#64748b]">
              {nextSla ? `Next SLA breach in ${nextSla.label}` : 'All SLA timers clear'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-[9px] border border-[#e2e8f0] bg-white p-5">
          <span className="font-heading text-[30px] font-semibold leading-none text-[#0f766e]">
            {String(acknowledgedCount).padStart(2, '0')}
          </span>
          <div className="space-y-0.5">
            <p className="text-[13px] font-semibold text-[#0f172a]">Acknowledged today</p>
            <p className="text-[11px] text-[#64748b]">{ackRate}% confirmed by patient</p>
          </div>
        </div>
      </div>

      {/* Patient encounters table */}
      <section className="overflow-hidden rounded-[9px] border border-[#e2e8f0] bg-white">
        {/* Queue filters */}
        <div className="flex flex-wrap items-center gap-3 border-b border-[#e2e8f0] p-4">
          <button
            type="button"
            onClick={() => {
              setFilterMode('ALL');
              setPage(1);
            }}
            className={`rounded-[5px] px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
              filterMode === 'ALL'
                ? 'bg-[#e6f4f1] text-[#0f766e]'
                : 'text-[#64748b] hover:bg-[#f8fafc]'
            }`}
          >
            {`All active  ${episodes.length}`}
          </button>

          <button
            type="button"
            onClick={() => {
              setFilterMode('MINE');
              setPage(1);
            }}
            className={`rounded-[5px] px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              filterMode === 'MINE'
                ? 'bg-[#e6f4f1] text-[#0f766e]'
                : 'text-[#64748b] hover:bg-[#f8fafc]'
            }`}
          >
            {`Needs my review  ${String(needsMyReviewCount).padStart(2, '0')}`}
          </button>

          <div className="flex h-[38px] w-full items-center gap-2 rounded-[6px] bg-[#f8fafc] px-2.5 sm:w-[330px]">
            <img
              src="/icons/console/search-encounter.svg"
              alt=""
              width={20}
              height={20}
              className="h-5 w-5 shrink-0"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, MRN or encounter"
              aria-label="Search patient reference, MRN, or encounter"
              className="w-full bg-transparent text-[12px] text-[#0f172a] placeholder-[#64748b] focus:outline-none"
            />
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <span className="rounded-[5px] bg-[#f8fafc] px-2.5 py-1.5 text-[11px] font-medium text-[#475569]">
              Facility: {facilityName.split(' ')[0]}
            </span>

            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'DESC' ? 'ASC' : 'DESC'))}
              className="rounded-[5px] bg-[#f8fafc] px-2.5 py-1.5 text-[11px] font-medium text-[#475569] hover:bg-[#f1f5f9]"
            >
              {sortOrder === 'DESC' ? 'Newest first ↓' : 'Oldest first ↑'}
            </button>
          </div>
        </div>

        {/* Responsive Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[10px] font-semibold tracking-[0.04em] text-[#64748b]">
                <th className="px-5 py-3">PATIENT / ENCOUNTER</th>
                <th className="px-4 py-3">DISCHARGED</th>
                <th className="px-4 py-3">IDENTITY GATE</th>
                <th className="px-4 py-3">PLAN STATUS</th>
                <th className="px-4 py-3">ASSIGNED TO</th>
                <th className="px-4 py-3">QUESTIONS</th>
                <th className="px-5 py-3">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0]">
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-[#64748b]">
                    No active care transitions match the current filter.
                  </td>
                </tr>
              ) : (
                pageItems.map((ep) => {
                  const isVerified = ep.identityVerificationState === 'VERIFIED';
                  const isSelected = ep.episodeId === selectedEpisodeId;
                  const planKey = ep.latestVerificationState ?? 'IMPORTED_UNVERIFIED';
                  const sla = ep.earliestQuestionDueAt
                    ? formatSlaCountdown(ep.earliestQuestionDueAt, nowMs)
                    : null;

                  return (
                    <tr
                      key={ep.episodeId}
                      onClick={() => onSelectEpisode(ep.episodeId)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#f0fdfa]' : 'bg-white hover:bg-[#f8fafc]'
                      }`}
                    >
                      <td className="px-5 py-4">
                        <p className="text-[14px] font-semibold text-[#0f172a]">
                          {ep.externalPatientRef}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-[#64748b]">
                          {`${ep.externalPatientRef} · ${ep.encounterRef}`}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-mono text-[12px] font-medium text-[#0f172a]">
                          {formatUtcDateShort(ep.startedAt)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748b]">{ep.pathway}</p>
                      </td>

                      <td className="px-4 py-4 text-[10px]">
                        {isVerified ? (
                          <>
                            <p className="font-medium text-[#0f766e]">✓ 2 identifiers matched</p>
                            <p className="mt-0.5 text-[#64748b]">MRN + date of birth</p>
                          </>
                        ) : (
                          <>
                            <p className="font-medium text-[#92400e]">Identity not confirmed</p>
                            <p className="mt-0.5 text-[#64748b]">Required before opening</p>
                          </>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-block rounded-[5px] px-2.5 py-1 text-[11px] font-medium ${
                            PLAN_BADGE_STYLE[planKey] ?? PLAN_BADGE_STYLE.IMPORTED_UNVERIFIED
                          }`}
                        >
                          {PLAN_BADGE_LABEL[planKey] ?? 'Imported Unverified'}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-[12px] text-[#0f172a]">
                        {ep.assignedStaffName ?? 'Unassigned'}
                      </td>

                      <td className="px-4 py-4">
                        {ep.openQuestionsCount > 0 ? (
                          <>
                            <p className="text-[11px] font-medium text-[#b45309]">
                              {ep.openQuestionsCount} needs review
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-[#64748b]">
                              {sla ? sla.label : '—'}
                            </p>
                          </>
                        ) : ep.acknowledgementStatus ? (
                          <>
                            <p className="text-[11px] font-medium text-[#64748b]">Acknowledged</p>
                            <p className="mt-0.5 font-mono text-[10px] text-[#64748b]">
                              {ep.acknowledgedAt ? formatUtcDateShort(ep.acknowledgedAt) : '—'}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-[11px] font-medium text-[#64748b]">
                              No open questions
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-[#64748b]">—</p>
                          </>
                        )}
                      </td>

                      <td
                        className="px-5 py-4"
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                      >
                        {!isVerified ? (
                          <button
                            type="button"
                            onClick={() => {
                              setGateEpisode(ep);
                              setGateIdentifier(ep.externalPatientRef);
                              setGateDob('');
                              setGateError(null);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#0f172a] px-2.5 py-2 text-[11px] font-semibold text-white hover:bg-[#1e293b]"
                          >
                            <img
                              src="/icons/console/verify-lock.svg"
                              alt=""
                              width={16}
                              height={16}
                              className="h-4 w-4 shrink-0"
                            />
                            <span>Verify identity</span>
                          </button>
                        ) : planKey === 'CLINICIAN_CONFIRMED' && !ep.latestDraftPendingPublish ? (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectEpisode(ep.episodeId);
                              onOpenPlanEditor(ep.episodeId, true);
                            }}
                            className="inline-flex items-center rounded-[6px] border border-[#e2e8f0] bg-white px-2.5 py-2 text-[11px] font-semibold text-[#0f766e] hover:bg-[#f0fdfa]"
                          >
                            View snapshot →
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectEpisode(ep.episodeId);
                              onOpenPlanEditor(ep.episodeId, false);
                            }}
                            className="inline-flex items-center rounded-[6px] border border-[#e2e8f0] bg-white px-2.5 py-2 text-[11px] font-semibold text-[#0f766e] hover:bg-[#f0fdfa]"
                          >
                            Open plan →
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-[11px] text-[#64748b]">
          <p>{`Showing ${pageItems.length} of ${filtered.length} active encounters`}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="hover:text-[#0f172a] disabled:opacity-40"
            >
              ← Previous
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setPage(pageNum)}
                className={`px-1.5 font-mono ${
                  pageNum === safePage ? 'font-bold text-[#0f766e]' : 'hover:text-[#0f172a]'
                }`}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="hover:text-[#0f172a] disabled:opacity-40"
            >
              Next →
            </button>
          </div>
        </div>
      </section>

      {/* Identity safety gate banner */}
      <div className="flex items-start gap-3 rounded-[8px] bg-[#e8f3f1] p-4">
        <img
          src="/icons/console/identity-shield.svg"
          alt=""
          width={20}
          height={20}
          className="mt-0.5 h-5 w-5 shrink-0"
        />
        <div className="space-y-0.5 text-[12px]">
          <p className="font-semibold text-[#0f766e]">Two identifiers. Every encounter.</p>
          <p className="text-[#475569]">
            Confirm legal name, date of birth and MRN against the source record. Opening remains
            locked until identity is confirmed.
          </p>
        </div>
      </div>

      {/* Modal 1: Identity Confirmation Gate */}
      {gateEpisode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="identity-gate-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(15,23,42,0.48)] p-4"
        >
          <div className="w-full max-w-md rounded-[8px] border border-[#e2e8f0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.06em] text-[#0f766e]">
                  SAFETY GATE · TWO IDENTIFIERS
                </p>
                <h2
                  id="identity-gate-title"
                  className="mt-1 font-heading text-lg font-semibold text-[#0f172a]"
                >
                  Confirm patient identity
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGateEpisode(null)}
                className="rounded-[6px] bg-[#f8fafc] p-1.5 text-[#64748b] hover:text-[#0f172a]"
                aria-label="Close identity confirmation dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-xs text-[#475569]">
              Encounter <strong className="font-mono">{gateEpisode.encounterRef}</strong> (MRN:{' '}
              <strong className="font-mono">{gateEpisode.externalPatientRef}</strong>) is locked
              until two source identifiers are confirmed.
            </p>

            {gateError && (
              <div className="mt-3 rounded-[6px] border border-[#fecaca] bg-[#fef2f2] p-2.5 text-xs text-[#b91c1c]">
                {gateError}
              </div>
            )}

            <form onSubmit={handleGateSubmit} className="mt-4 space-y-3">
              <label className="block space-y-1 text-xs font-medium text-[#334155]">
                <span>1. Confirm MRN or Encounter Reference</span>
                <input
                  required
                  value={gateIdentifier}
                  onChange={(e) => setGateIdentifier(e.target.value)}
                  className="h-9 w-full rounded-[6px] border border-[#cbd5e1] px-3 font-mono text-xs text-[#0f172a] focus:border-[#0f766e] focus:outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs font-medium text-[#334155]">
                <span>2. Confirm Date of Birth (YYYY-MM-DD, e.g. 1958-03-14 if invite DOB set)</span>
                <input
                  type="text"
                  value={gateDob}
                  onChange={(e) => setGateDob(e.target.value)}
                  placeholder="YYYY-MM-DD"
                  className="h-9 w-full rounded-[6px] border border-[#cbd5e1] px-3 font-mono text-xs text-[#0f172a] focus:border-[#0f766e] focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGateEpisode(null)}
                  className="rounded-[6px] border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f172a]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={confirmGateMutation.isPending}
                  className="rounded-[6px] bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d625b] disabled:opacity-60"
                >
                  {confirmGateMutation.isPending ? 'Verifying...' : 'Confirm & Unlock Plan →'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Import Discharge */}
      {importOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-discharge-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(15,23,42,0.48)] p-4"
        >
          <div className="w-full max-w-xl rounded-[8px] border border-[#e2e8f0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.06em] text-[#0f766e]">
                  NEW TRANSITION OF CARE
                </p>
                <h2
                  id="import-discharge-title"
                  className="mt-1 font-heading text-lg font-semibold text-[#0f172a]"
                >
                  Import hospital discharge &amp; issue patient invite
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-[6px] bg-[#f8fafc] p-1.5 text-[#64748b]"
                aria-label="Close import modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleImportSubmit} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs font-medium text-[#334155]">
                  <span>MRN / Patient Reference</span>
                  <input
                    required
                    value={externalPatientRef}
                    onChange={(e) => setExternalPatientRef(e.target.value)}
                    className="h-9 w-full rounded-[6px] border border-[#cbd5e1] px-3 font-mono text-xs text-[#0f172a]"
                  />
                </label>

                <label className="block space-y-1 text-xs font-medium text-[#334155]">
                  <span>Encounter Reference</span>
                  <input
                    required
                    value={encounterRef}
                    onChange={(e) => setEncounterRef(e.target.value)}
                    className="h-9 w-full rounded-[6px] border border-[#cbd5e1] px-3 font-mono text-xs text-[#0f172a]"
                  />
                </label>

                <label className="block space-y-1 text-xs font-medium text-[#334155]">
                  <span>Clinical Pathway</span>
                  <input
                    required
                    value={pathway}
                    onChange={(e) => setPathway(e.target.value)}
                    className="h-9 w-full rounded-[6px] border border-[#cbd5e1] px-3 text-xs text-[#0f172a]"
                  />
                </label>

                <label className="block space-y-1 text-xs font-medium text-[#334155]">
                  <span>Verification DOB (YYYY-MM-DD)</span>
                  <input
                    required
                    value={verificationDob}
                    onChange={(e) => setVerificationDob(e.target.value)}
                    className="h-9 w-full rounded-[6px] border border-[#cbd5e1] px-3 font-mono text-xs text-[#0f172a]"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs font-medium text-[#334155]">
                <span>Sanitized Source Discharge Summary Text</span>
                <textarea
                  rows={4}
                  value={sourceSummaryText}
                  onChange={(e) => setSourceSummaryText(e.target.value)}
                  className="w-full rounded-[6px] border border-[#cbd5e1] p-2.5 font-mono text-xs text-[#0f172a]"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-[6px] border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f172a]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createEpisodeMutation.isPending}
                  className="rounded-[6px] bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d625b]"
                >
                  {createEpisodeMutation.isPending ? 'Importing...' : 'Import & Issue Invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
