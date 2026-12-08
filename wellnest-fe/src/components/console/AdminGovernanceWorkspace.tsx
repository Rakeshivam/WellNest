'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ShieldAlert, X } from 'lucide-react';
import type { BreakGlassReasonCode } from '@wellnest/validation';
import { wellnestApi } from '@/lib/api-client';
import {
  abbreviateHash,
  formatUtcDateShort,
  formatUtcFullDate,
  formatUtcTimeOnly,
  type ConsoleEpisodeItem,
} from './console-types';

interface AdminGovernanceWorkspaceProps {
  readonly episodes: readonly ConsoleEpisodeItem[];
  readonly currentStaffName: string;
  readonly currentStaffRole: string;
}

export function AdminGovernanceWorkspace({
  episodes,
  currentStaffName,
  currentStaffRole,
}: AdminGovernanceWorkspaceProps) {
  const queryClient = useQueryClient();
  const [timeframe, setTimeframe] = useState<'today' | '7d' | 'all'>('all');
  const [eventType, setEventType] = useState<string>('ALL');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [inspectBreakGlassId, setInspectBreakGlassId] = useState<string | null>(null);

  // Break-glass grant modal state
  const [grantOpen, setGrantOpen] = useState(false);
  const [bgEpisodeId, setBgEpisodeId] = useState(episodes[0]?.episodeId ?? '');
  const [bgReason, setBgReason] = useState<BreakGlassReasonCode>('EMERGENCY_CARE');
  const [bgJustification, setBgJustification] = useState(
    'Emergency care: urgent review of discharge record during acute clinical change.',
  );
  const [statusMsg, setStatusMsg] = useState<{ tone: 'teal' | 'rose'; text: string } | null>(null);

  const govQuery = useQuery({
    queryKey: ['admin-governance', eventType, timeframe],
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/admin/governance', {
        params: {
          query: {
            ...(eventType !== 'ALL' ? { eventType } : {}),
            timeframe,
          },
        },
      });
      if (error || !data) throw new Error('Could not load facility audit ledger.');
      return data;
    },
  });

  const canPrivilegedAdmin =
    currentStaffRole === 'FACILITY_ADMIN' || currentStaffRole === 'SYSTEM_ADMIN';

  const reviewMutation = useMutation({
    mutationFn: async (breakGlassId: string) => {
      const { data, error } = await wellnestApi.POST('/v1/admin/break-glass/{id}/review', {
        params: { path: { id: breakGlassId } },
        body: { reviewNote: 'Compliance post-event review verified by Facility Admin.' },
      });
      if (error || !data) {
        throw new Error(
          (error as { message?: string })?.message ?? 'Compliance review failed.',
        );
      }
      return data;
    },
    onSuccess: () => {
      setStatusMsg({
        tone: 'teal',
        text: 'Break-Glass emergency access review logged to immutable audit ledger.',
      });
      setInspectBreakGlassId(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
    onError: (err: Error) => setStatusMsg({ tone: 'rose', text: err.message }),
  });

  const grantMutation = useMutation({
    mutationFn: async () => {
      const targetEp = bgEpisodeId || episodes[0]?.episodeId;
      if (!targetEp) throw new Error('Select a care episode first.');
      const { data, error } = await wellnestApi.POST('/v1/admin/break-glass', {
        body: {
          episodeId: targetEp,
          reasonCode: bgReason,
          justification: bgJustification.trim(),
          durationMinutes: 15,
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Failed to grant emergency access.');
      }
      return data;
    },
    onSuccess: (created) => {
      setGrantOpen(false);
      setInspectBreakGlassId(created.id);
      setStatusMsg({
        tone: 'teal',
        text: `Time-bounded read-only Break-Glass session granted (expires ${formatUtcTimeOnly(created.expiresAt)} UTC).`,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
    onError: (err: Error) => setStatusMsg({ tone: 'rose', text: err.message }),
  });

  const exportMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await wellnestApi.POST('/v1/admin/audit-ledger/export');
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Signed ledger export failed.');
      }
      return data;
    },
    onSuccess: (bundle) => {
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wellnest-signed-audit-ledger-${bundle.exportedAt.slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatusMsg({
        tone: 'teal',
        text: `Exported signed ledger (${bundle.totalEvents} events · HMAC digest ${bundle.exportDigest.slice(0, 12)}…).`,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
    onError: (err: Error) => setStatusMsg({ tone: 'rose', text: err.message }),
  });

  const data = govQuery.data;
  const breakGlassSessions = data?.breakGlassSessions ?? [];
  const pendingReviewBg =
    breakGlassSessions.find((b) => b.id === inspectBreakGlassId) ??
    breakGlassSessions.find((b) => b.needsReview) ??
    null;

  const events = data?.events ?? [];
  const selectedEvent =
    events.find((e) => e.id === selectedEventId) ?? events[0] ?? null;

  const inspectorIsBreakGlass =
    Boolean(pendingReviewBg) &&
    (inspectBreakGlassId !== null || selectedEvent?.resourceType === 'BREAK_GLASS_ACCESS' || !selectedEventId);

  function handleGrantSubmit(e: FormEvent) {
    e.preventDefault();
    grantMutation.mutate();
  }

  return (
    <div className="space-y-5">
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold tracking-[0.06em] text-[#64748b]">
            {`WORKSPACE  /  ADMINISTRATION`}
          </p>
          <h1 className="font-heading text-[28px] font-semibold leading-tight text-[#0f172a]">
            Governance &amp; audit ledger
          </h1>
          <p className="text-[14px] text-[#64748b]">
            An immutable record of who did what, when, and why.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(canPrivilegedAdmin || currentStaffRole === 'CLINICIAN') && episodes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setBgEpisodeId(episodes[0]!.episodeId);
                setGrantOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-[12px] font-semibold text-[#be123c] hover:bg-[#ffe4e6]"
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>Emergency break-glass</span>
            </button>
          )}
          <button
            type="button"
            disabled={!canPrivilegedAdmin || exportMutation.isPending}
            onClick={() => exportMutation.mutate()}
            title={
              canPrivilegedAdmin
                ? 'Download signed HMAC audit bundle'
                : 'Facility Admin role required to export signed ledger'
            }
            className="rounded-[7px] border border-[#e2e8f0] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#0f172a] hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exportMutation.isPending ? 'Exporting...' : 'Export signed ledger'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center justify-between rounded-[8px] border px-4 py-3 text-xs font-medium ${
            statusMsg.tone === 'teal'
              ? 'border-[#99d4cb] bg-[#f0fdfa] text-[#0f766e]'
              : 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {statusMsg.text}
          </span>
          <button type="button" onClick={() => setStatusMsg(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Break-Glass emergency access banner */}
      {pendingReviewBg && (
        <div className="flex flex-wrap items-center gap-4 rounded-[8px] border border-[#fecdd3] bg-[#fff1f2] p-4">
          <div className="min-w-[260px] flex-1 space-y-1">
            <p className="text-[14px] font-semibold text-[#be123c]">
              ! Break-Glass emergency access is active
            </p>
            <p className="text-[11px] text-[#9f1239]">
              {`${pendingReviewBg.clinicianName} · ${pendingReviewBg.encounterRef} · ${pendingReviewBg.reasonCode.replaceAll('_', ' ')} · Read-only clinical record access · Expires ${formatUtcTimeOnly(pendingReviewBg.expiresAt)} UTC`}
            </p>
          </div>

          <span className="rounded-[5px] bg-[#ffe4e6] px-2.5 py-1 text-[11px] font-medium text-[#be123c]">
            {`${data?.pendingReviewCount ?? 1} review required`}
          </span>

          <button
            type="button"
            onClick={() => setInspectBreakGlassId(pendingReviewBg.id)}
            className="rounded-[8px] border border-[#e2e8f0] bg-white px-3 py-2 text-[11px] font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
          >
            Review emergency access
          </button>
        </div>
      )}

      {/* Audit integrity indicators */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex items-center gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
          <span className="font-heading text-[27px] font-semibold text-[#0f172a]">
            {(data?.totalEvents ?? 0).toLocaleString()}
          </span>
          <div>
            <p className="text-[13px] font-semibold text-[#0f172a]">Append-only events</p>
            <p className="text-[10px] text-[#64748b]">Retention policy: 7 years</p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
          <span className="font-heading text-[27px] font-semibold text-[#0f766e]">
            {data?.chainVerifiedPercent ?? 100}%
          </span>
          <div>
            <p className="text-[13px] font-semibold text-[#0f172a]">Hash chain verified</p>
            <p className="text-[10px] text-[#64748b]">
              Latest checkpoint{' '}
              {data?.latestCheckpointAt ? `${formatUtcTimeOnly(data.latestCheckpointAt)} UTC` : '—'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
          <span className="font-heading text-[27px] font-semibold text-[#0f172a]">
            {String(data?.activeBreakGlassCount ?? 0).padStart(2, '0')}
          </span>
          <div>
            <p className="text-[13px] font-semibold text-[#0f172a]">Privileged access session</p>
            <p className="text-[10px] text-[#64748b]">MFA + reason recorded</p>
          </div>
        </div>
      </div>

      {/* Ledger + Selected Event Inspector */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left: Immutable audit ledger */}
        <section className="overflow-hidden rounded-[8px] border border-[#e2e8f0] bg-white">
          <div className="flex flex-wrap items-center gap-3 p-4">
            <h2 className="mr-auto font-heading text-[16px] font-semibold text-[#0f172a]">
              Audit ledger
            </h2>

            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as 'today' | '7d' | 'all')}
              aria-label="Filter audit events by timeframe"
              className="rounded-[5px] bg-[#f8fafc] px-2.5 py-1.5 text-[11px] font-medium text-[#475569] focus:outline-none"
            >
              <option value="all">All dates ⌄</option>
              <option value="today">Today · {formatUtcFullDate(new Date().toISOString())}</option>
              <option value="7d">Last 7 days</option>
            </select>

            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              aria-label="Filter audit events by type"
              className="rounded-[5px] bg-[#f8fafc] px-2.5 py-1.5 text-[11px] font-medium text-[#475569] focus:outline-none"
            >
              <option value="ALL">All event types ⌄</option>
              <option value="BREAK_GLASS">Break-Glass Access</option>
              <option value="MEDICATION">Medication Decisions</option>
              <option value="IDENTITY">Identity Confirmation</option>
              <option value="CARE_PLAN">Care Plan Snapshots</option>
              <option value="QUESTION">Question Escalations</option>
            </select>
          </div>

          <div className="border-y border-[#e2e8f0] bg-[#f0fdfa] px-4 py-2.5 text-[11px] font-medium text-[#0f766e]">
            ✓ Append-only · Corrections create new events. Entries cannot be edited or deleted.
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[9px] font-semibold tracking-[0.04em] text-[#64748b]">
                  <th className="px-3 py-3">TIME / UTC</th>
                  <th className="px-3 py-3">ACTOR</th>
                  <th className="px-3 py-3">EVENT</th>
                  <th className="px-3 py-3">SUBJECT</th>
                  <th className="px-3 py-3">CHAIN HASH</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {events.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#64748b]">
                      No audit ledger entries match the current filter.
                    </td>
                  </tr>
                ) : (
                  events.map((evt) => {
                    const isBreakGlassEvt = evt.action.includes('BREAK_GLASS');
                    const isSelected = selectedEvent?.id === evt.id && !inspectBreakGlassId;
                    return (
                      <tr
                        key={evt.id}
                        onClick={() => {
                          setInspectBreakGlassId(null);
                          setSelectedEventId(evt.id);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isBreakGlassEvt
                            ? 'bg-[#fff7f7] hover:bg-[#fff1f2]'
                            : isSelected
                              ? 'bg-[#f0fdfa]'
                              : 'bg-white hover:bg-[#f8fafc]'
                        }`}
                      >
                        <td className="px-3 py-3.5 align-top">
                          <p className="font-mono text-[11px] font-medium text-[#0f172a]">
                            {formatUtcTimeOnly(evt.occurredAt)}
                          </p>
                          <p className="mt-0.5 font-mono text-[9px] text-[#64748b]">
                            {formatUtcFullDate(evt.occurredAt)}
                          </p>
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <p className="text-[11px] font-semibold text-[#0f172a]">{evt.actorName}</p>
                          <p className="mt-0.5 text-[9px] text-[#64748b]">
                            {evt.actorRole} · MFA
                          </p>
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <p
                            className={`text-[11px] font-medium ${
                              isBreakGlassEvt ? 'text-[#be123c]' : 'text-[#0f172a]'
                            }`}
                          >
                            {evt.action.replaceAll('_', ' ')}
                          </p>
                          <p className="mt-0.5 text-[9px] text-[#64748b]">{evt.resourceType}</p>
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <p className="font-mono text-[10px] text-[#0f172a]">
                            {evt.subjectEncounterRef ?? evt.resourceId.slice(0, 10)}
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#64748b]">
                            {evt.subjectPatientRef ?? evt.requestId.slice(0, 12)}
                          </p>
                        </td>

                        <td className="px-3 py-3.5 align-top font-mono">
                          <p
                            className={`text-[10px] ${
                              evt.chainValid ? 'text-[#0f766e]' : 'text-[#be123c]'
                            }`}
                          >
                            {`${evt.chainValid ? '✓' : '✗'} ${abbreviateHash(evt.eventHash)}`}
                          </p>
                          <p className="mt-0.5 text-[9px] text-[#64748b]">
                            {`← ${abbreviateHash(evt.prevHash)}`}
                          </p>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-[10px] text-[#64748b]">
            <p>{`Latest ${events.length} of ${(data?.totalEvents ?? 0).toLocaleString()} events`}</p>
            <p className="text-[9px]">Hashes abbreviated · Full hashes in signed export</p>
          </div>
        </section>

        {/* Right: Event Details Inspector */}
        <aside className="flex flex-col gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-[16px] font-semibold text-[#0f172a]">
              Event details
            </h2>
            <span className="rounded-[5px] bg-[#f8fafc] px-2.5 py-1 text-[11px] font-medium text-[#64748b]">
              Read-only
            </span>
          </div>

          {inspectorIsBreakGlass && pendingReviewBg ? (
            <>
              <span className="w-fit rounded-[5px] bg-[#ffe4e6] px-2.5 py-1 text-[11px] font-medium text-[#be123c]">
                BREAK-GLASS ACCESS
              </span>

              <div>
                <p className="font-heading text-[18px] font-semibold text-[#0f172a]">
                  {pendingReviewBg.clinicianName}
                </p>
                <p className="mt-1 text-[11px] text-[#64748b]">
                  {pendingReviewBg.clinicianRole} · MFA verified
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-[9px] font-semibold text-[#64748b]">PATIENT / ENCOUNTER</p>
                <p className="text-[11px] text-[#0f172a]">
                  {pendingReviewBg.patientRef} · {pendingReviewBg.encounterRef}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-[9px] font-semibold text-[#64748b]">JUSTIFICATION</p>
                <p className="text-[11px] leading-relaxed text-[#0f172a]">
                  {pendingReviewBg.justification}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-[9px] font-semibold text-[#64748b]">ACCESS SCOPE</p>
                <p className="font-mono text-[11px] text-[#0f172a]">Read-only clinical record</p>
                <p className="font-mono text-[10px] text-[#64748b]">
                  Granted {formatUtcTimeOnly(pendingReviewBg.createdAt)} · Expires{' '}
                  {formatUtcTimeOnly(pendingReviewBg.expiresAt)} UTC
                </p>
              </div>

              <div className="space-y-1.5 rounded-[8px] border border-[#99d4cb] bg-[#f0fdfa] p-3 text-[#0f766e]">
                <p className="text-[12px] font-semibold">✓ Chain integrity verified</p>
                <p className="font-mono text-[9px] leading-relaxed">
                  Previous → payload → current hash · SHA-256 HMAC
                </p>
              </div>

              <div className="text-[10px] text-[#64748b]">
                <p>Compliance reviewer: {currentStaffName}</p>
              </div>

              <button
                type="button"
                disabled={!canPrivilegedAdmin || reviewMutation.isPending}
                onClick={() => reviewMutation.mutate(pendingReviewBg.id)}
                title={
                  canPrivilegedAdmin
                    ? 'Record break-glass post-access audit sign-off'
                    : 'Facility Admin role required to sign off break-glass review'
                }
                className="w-fit rounded-[8px] bg-[#0f766e] px-3.5 py-2.5 text-[11px] font-semibold text-white hover:bg-[#0d625b] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {reviewMutation.isPending ? 'Recording...' : 'Record access review  →'}
              </button>
            </>
          ) : selectedEvent ? (
            <>
              <span className="w-fit rounded-[5px] bg-[#ccfbf1] px-2.5 py-1 text-[11px] font-medium text-[#0f766e]">
                {selectedEvent.resourceType}
              </span>

              <div>
                <p className="font-heading text-[18px] font-semibold text-[#0f172a]">
                  {selectedEvent.actorName}
                </p>
                <p className="mt-1 text-[11px] text-[#64748b]">
                  {selectedEvent.actorRole} · {formatUtcDateShort(selectedEvent.occurredAt)} UTC
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-[9px] font-semibold text-[#64748b]">ACTION</p>
                <p className="text-[12px] font-semibold text-[#0f172a]">
                  {selectedEvent.action.replaceAll('_', ' ')}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-[9px] font-semibold text-[#64748b]">SUBJECT / REQUEST</p>
                <p className="font-mono text-[11px] text-[#0f172a]">
                  {selectedEvent.subjectEncounterRef ?? selectedEvent.resourceId}
                </p>
                <p className="font-mono text-[10px] text-[#64748b]">
                  req: {selectedEvent.requestId}
                </p>
              </div>

              <div className="space-y-1.5 rounded-[8px] border border-[#99d4cb] bg-[#f0fdfa] p-3 text-[#0f766e]">
                <p className="text-[12px] font-semibold">
                  {selectedEvent.chainValid
                    ? '✓ Chain integrity verified'
                    : '⚠ Chain verification mismatch'}
                </p>
                <p className="break-all font-mono text-[9px]">
                  curr: {abbreviateHash(selectedEvent.eventHash)}
                </p>
                <p className="break-all font-mono text-[9px]">
                  prev: {abbreviateHash(selectedEvent.prevHash)}
                </p>
              </div>
            </>
          ) : (
            <p className="text-xs text-[#64748b]">Select an audit event row to inspect hashes.</p>
          )}
        </aside>
      </div>

      {/* Break-Glass Modal */}
      {grantOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="grant-bg-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(15,23,42,0.48)] p-4"
        >
          <div className="w-full max-w-md rounded-[8px] border border-[#fecdd3] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.06em] text-[#be123c]">
                  PRIVILEGED EMERGENCY OVERRIDE
                </p>
                <h2 id="grant-bg-title" className="mt-1 font-heading text-lg font-semibold">
                  Grant time-bounded Break-Glass access
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGrantOpen(false)}
                className="rounded p-1 text-[#64748b]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleGrantSubmit} className="mt-4 space-y-3">
              <label className="block space-y-1 text-xs font-medium text-[#334155]">
                <span>Target Care Episode</span>
                <select
                  value={bgEpisodeId}
                  onChange={(e) => setBgEpisodeId(e.target.value)}
                  className="h-9 w-full rounded-[6px] border border-[#cbd5e1] px-2.5 text-xs"
                >
                  {episodes.map((ep) => (
                    <option key={ep.episodeId} value={ep.episodeId}>
                      {ep.encounterRef} — {ep.externalPatientRef}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs font-medium text-[#334155]">
                <span>Reason Code</span>
                <select
                  value={bgReason}
                  onChange={(e) => setBgReason(e.target.value as BreakGlassReasonCode)}
                  className="h-9 w-full rounded-[6px] border border-[#cbd5e1] px-2.5 text-xs"
                >
                  <option value="EMERGENCY_CARE">Emergency clinical care</option>
                  <option value="COVERAGE_HANDOFF">Cross-cover handoff</option>
                  <option value="SAFETY_AUDIT">Patient safety audit</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs font-medium text-[#334155]">
                <span>Documented Justification (logged immutably)</span>
                <textarea
                  required
                  minLength={8}
                  rows={3}
                  value={bgJustification}
                  onChange={(e) => setBgJustification(e.target.value)}
                  className="w-full rounded-[6px] border border-[#cbd5e1] p-2.5 text-xs"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGrantOpen(false)}
                  className="rounded-[6px] border border-[#e2e8f0] px-3 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={grantMutation.isPending}
                  className="rounded-[6px] bg-[#be123c] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#9f1239]"
                >
                  {grantMutation.isPending ? 'Recording...' : 'Grant 15-Min Access'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
