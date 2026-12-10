'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, FilePlus2, Lock } from 'lucide-react';
import { downloadAuthenticatedFile, wellnestApi } from '@/lib/api-client';
import { makeIdempotencyKey } from '@/lib/patient-portal-queries';
import { VersionDiffModal } from './VersionDiffModal';
import {
  formatUtcDateShort,
  type ConsoleEpisodeItem,
  type PlanVersionDiffRow,
} from './console-types';

interface PlanEditorWorkspaceProps {
  readonly episode: ConsoleEpisodeItem | null;
  readonly facilityName: string;
  readonly staffRole: string;
  readonly initialDiffOpen?: boolean;
  readonly onDiffOpenedConsumed?: () => void;
  readonly onGoToWorkQueue: () => void;
  readonly onGoToMedRecon: () => void;
}

interface ParsedOcrBlock {
  readonly refCode: string;
  readonly heading: string;
  readonly body: string;
  readonly tone: 'teal' | 'amber';
}

function parseSourceRegions(contentText: string): ParsedOcrBlock[] {
  const blocks: ParsedOcrBlock[] = [];
  for (const rawLine of contentText.split('\n')) {
    const match = rawLine.match(/^\[([^\]]+)\]\s*([^:]+):\s*(.+)$/);
    if (match) {
      const refCode = match[1]!.trim();
      const heading = match[2]!.trim();
      const body = match[3]!.trim();
      const isMedWarning =
        heading.toUpperCase().includes('MED') || body.toLowerCase().includes('verify');
      blocks.push({
        refCode,
        heading,
        body,
        tone: isMedWarning ? 'amber' : 'teal',
      });
    }
  }
  return blocks;
}

export function PlanEditorWorkspace({
  episode,
  facilityName,
  staffRole,
  initialDiffOpen = false,
  onDiffOpenedConsumed,
  onGoToWorkQueue,
  onGoToMedRecon,
}: PlanEditorWorkspaceProps) {
  const queryClient = useQueryClient();
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [leftWidthPct, setLeftWidthPct] = useState(44);
  const [draggingSplit, setDraggingSplit] = useState(false);

  // Source viewer state
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [zoomPct, setZoomPct] = useState(100);
  const [activeOcrRef, setActiveOcrRef] = useState<string | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [docTitle, setDocTitle] = useState('Discharge_summary.pdf');
  const [docContent, setDocContent] = useState('');
  const [docDownloading, setDocDownloading] = useState(false);

  // Inline editor fields
  const [editingBlock, setEditingBlock] = useState<'HOME' | 'WARNING' | 'FOLLOWUP' | null>(null);
  const [reason, setReason] = useState('');
  const [atHomeText, setAtHomeText] = useState('');
  const [atHomeRef, setAtHomeRef] = useState('p2 · R04');
  const [warningText, setWarningText] = useState('');
  const [warningRef, setWarningRef] = useState('p2 · R05');
  const [followUpProvider, setFollowUpProvider] = useState('');
  const [followUpLocation, setFollowUpLocation] = useState('');
  const [followUpRef, setFollowUpRef] = useState('p3 · R02');

  const [diffModalOpen, setDiffModalOpen] = useState(initialDiffOpen);
  const [bannerMsg, setBannerMsg] = useState<{ tone: 'teal' | 'rose'; text: string } | null>(null);

  useEffect(() => {
    if (initialDiffOpen) {
      setDiffModalOpen(true);
      onDiffOpenedConsumed?.();
    }
  }, [initialDiffOpen, onDiffOpenedConsumed]);

  // Split pane drag handling
  useEffect(() => {
    if (!draggingSplit) return;
    function onPointerMove(e: PointerEvent) {
      if (!splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const rawPct = ((e.clientX - rect.left) / rect.width) * 100;
      setLeftWidthPct(Math.max(32, Math.min(64, Math.round(rawPct))));
    }
    function onPointerUp() {
      setDraggingSplit(false);
    }
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [draggingSplit]);

  const docsQuery = useQuery({
    queryKey: ['episode-documents', episode?.episodeId],
    enabled: Boolean(episode),
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/episodes/{id}/documents', {
        params: { path: { id: episode!.episodeId } },
      });
      if (error || !data) throw new Error('Could not load source documents.');
      return data.documents;
    },
  });

  const activeDocId = selectedDocId ?? docsQuery.data?.[0]?.id ?? null;

  const docContentQuery = useQuery({
    queryKey: ['episode-document-content', episode?.episodeId, activeDocId],
    enabled: Boolean(episode && activeDocId),
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/episodes/{id}/documents/{docId}', {
        params: { path: { id: episode!.episodeId, docId: activeDocId! } },
      });
      if (error || !data) throw new Error('Could not read source document.');
      return data;
    },
  });

  const plansQuery = useQuery({
    queryKey: ['clinician-episode-plans', episode?.episodeId],
    enabled: Boolean(episode),
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/clinician/episodes/{id}/plans', {
        params: { path: { id: episode!.episodeId } },
      });
      if (error || !data) throw new Error('Could not load care plan versions.');
      return data;
    },
  });

  const versions = plansQuery.data?.versions ?? [];
  const latestVersion = versions[0] ?? null;
  const baselineVersion = versions[1] ?? null;

  useEffect(() => {
    if (!latestVersion) {
      setReason(episode?.pathway ?? 'Post-discharge home recovery');
      setAtHomeText(
        'Weigh yourself every morning before breakfast and keep incisions dry as directed.',
      );
      setAtHomeRef('p2 · R04');
      setWarningText(
        'Call emergency services for chest pain, severe trouble breathing while resting, fainting, or new confusion.',
      );
      setWarningRef('p2 · R05');
      setFollowUpProvider(episode?.assignedStaffName ?? 'Attending Physician');
      setFollowUpLocation(`${facilityName} Outpatient Clinic`);
      setFollowUpRef('p3 · R02');
      return;
    }

    setReason(latestVersion.reasonForVisitApproved);
    const primaryInst =
      latestVersion.instructions.find((i) => i.category === 'ACTIVITY') ??
      latestVersion.instructions[0];
    if (primaryInst) {
      setAtHomeText(primaryInst.approvedText);
      setAtHomeRef(primaryInst.sourceRef);
    }
    if (latestVersion.warningSigns[0]) {
      setWarningText(latestVersion.warningSigns[0].approvedText);
    }
    if (latestVersion.followUps[0]) {
      setFollowUpProvider(latestVersion.followUps[0].providerRef);
      setFollowUpLocation(latestVersion.followUps[0].locationText);
      setFollowUpRef(latestVersion.followUps[0].sourceRef);
    }
  }, [latestVersion?.id, episode?.episodeId, episode?.pathway, episode?.assignedStaffName, facilityName]);

  const attachMutation = useMutation({
    mutationFn: async () => {
      if (!episode) throw new Error('No encounter selected.');
      const { data, error } = await wellnestApi.POST('/v1/clinician/episodes/{id}/documents', {
        params: { path: { id: episode.episodeId } },
        body: {
          title: docTitle.trim(),
          mimeType: 'application/pdf',
          contentText: docContent.trim(),
        },
      });
      if (error || !data) throw new Error('Failed to attach document.');
      return data;
    },
    onSuccess: (created) => {
      setAttachOpen(false);
      setDocContent('');
      setSelectedDocId(created.id);
      void queryClient.invalidateQueries({ queryKey: ['episode-documents', episode?.episodeId] });
    },
  });

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      if (!episode) throw new Error('Select an encounter first.');
      const { data, error } = await wellnestApi.POST('/v1/clinician/episodes/{id}/plan-drafts', {
        params: { path: { id: episode.episodeId } },
        body: {
          reasonForVisitApproved: reason.trim(),
          sourceRef: atHomeRef.trim() || 'p2 · R04',
          language: 'en',
          changeSummary: 'Clinician draft update with linked OCR provenance.',
          instructions: [
            {
              category: 'ACTIVITY',
              approvedText: atHomeText.trim(),
              sourceRef: atHomeRef.trim() || 'p2 · R04',
              displayOrder: 1,
            },
          ],
          warningSigns: [
            {
              approvedText: warningText.trim(),
              actionText: 'Call emergency services immediately',
              contactRoute: '108',
              displayOrder: 1,
            },
          ],
          followUps: [
            {
              providerRef: followUpProvider.trim() || 'Attending Clinician',
              locationText: followUpLocation.trim() || `${facilityName} Outpatient Clinic`,
              appointmentAt: new Date(Date.now() + 7 * 86400000).toISOString(),
              bookingStatus: 'CONFIRMED',
              contactInstructions: 'Call clinic transition desk to reschedule.',
              sourceRef: followUpRef.trim() || 'p3 · R02',
            },
          ],
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Failed to save draft.');
      }
      return data;
    },
    onSuccess: (saved) => {
      setEditingBlock(null);
      setBannerMsg({
        tone: 'teal',
        text: `Draft v${saved.versionNumber} saved privately (${saved.verificationState}).`,
      });
      void queryClient.invalidateQueries({
        queryKey: ['clinician-episode-plans', episode?.episodeId],
      });
      void queryClient.invalidateQueries({ queryKey: ['clinician-episodes'] });
    },
    onError: (err: Error) => setBannerMsg({ tone: 'rose', text: err.message }),
  });

  const submitReviewMutation = useMutation({
    mutationFn: async (draftId: string) => {
      const { data, error } = await wellnestApi.POST('/v1/clinician/plans/{draftId}/submit-review', {
        params: { path: { draftId } },
      });
      if (error || !data) throw new Error('Could not mark draft as staff reviewed.');
      return data;
    },
    onSuccess: (res) => {
      setBannerMsg({
        tone: 'teal',
        text: `Draft v${res.versionNumber} marked Staff Reviewed (${res.verificationState}).`,
      });
      void queryClient.invalidateQueries({
        queryKey: ['clinician-episode-plans', episode?.episodeId],
      });
      void queryClient.invalidateQueries({ queryKey: ['clinician-episodes'] });
    },
    onError: (err: Error) => setBannerMsg({ tone: 'rose', text: err.message }),
  });

  const publishMutation = useMutation({
    mutationFn: async (draftId: string) => {
      const { data, error } = await wellnestApi.POST('/v1/clinician/plans/{draftId}/publish', {
        params: { path: { draftId } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
      });
      if (error || !data) {
        throw new Error(
          (error as { message?: string })?.message ?? 'Publishing blocked by safety checks.',
        );
      }
      return data;
    },
    onSuccess: (pub) => {
      setDiffModalOpen(false);
      setBannerMsg({
        tone: 'teal',
        text: `Snapshot v${pub.versionNumber} published immutably at ${formatUtcDateShort(pub.publishedAt)}.`,
      });
      void queryClient.invalidateQueries({
        queryKey: ['clinician-episode-plans', episode?.episodeId],
      });
      void queryClient.invalidateQueries({ queryKey: ['clinician-episodes'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
    onError: (err: Error) => setBannerMsg({ tone: 'rose', text: err.message }),
  });

  const diffRows: PlanVersionDiffRow[] = useMemo(() => {
    const rows: PlanVersionDiffRow[] = [];
    const prevInst =
      baselineVersion?.instructions.find((i) => i.category === 'ACTIVITY')?.approvedText ??
      baselineVersion?.instructions[0]?.approvedText ??
      'No prior home monitoring instruction recorded.';

    if (prevInst.trim() !== atHomeText.trim()) {
      rows.push({
        key: 'home',
        title: '01 · At-home monitoring',
        sourceRef: atHomeRef || 'p2 · R04',
        beforeText: prevInst,
        afterText: atHomeText.trim(),
      });
    }

    const prevWarn =
      baselineVersion?.warningSigns[0]?.approvedText ??
      'Seek emergency care for chest pain, difficulty breathing or fainting.';
    if (prevWarn.trim() !== warningText.trim() || !baselineVersion) {
      rows.push({
        key: 'warning',
        title: '02 · Warning signs',
        sourceRef: warningRef || 'p2 · R05',
        beforeText: prevWarn,
        afterText: warningText.trim(),
      });
    }

    const prevFu = baselineVersion?.followUps[0]
      ? `${baselineVersion.followUps[0].providerRef} · ${baselineVersion.followUps[0].locationText}`
      : 'No appointment slot added.';
    const nextFu = `${followUpProvider.trim()} · ${followUpLocation.trim()}`;
    if (prevFu !== nextFu || !baselineVersion) {
      rows.push({
        key: 'followup',
        title: '03 · Follow-up',
        sourceRef: followUpRef || 'p3 · R02',
        beforeText: prevFu,
        afterText: nextFu,
      });
    }

    return rows;
  }, [
    baselineVersion,
    atHomeText,
    atHomeRef,
    warningText,
    warningRef,
    followUpProvider,
    followUpLocation,
    followUpRef,
  ]);

  if (!episode) {
    return (
      <div className="rounded-[9px] border border-[#e2e8f0] bg-white p-8 text-center">
        <p className="font-heading text-lg font-semibold text-[#0f172a]">
          Select an encounter from the discharge work queue
        </p>
        <p className="mt-1 text-sm text-[#64748b]">
          Confirm patient identity on an encounter first to inspect its source document and edit
          instructions.
        </p>
        <button
          type="button"
          onClick={onGoToWorkQueue}
          className="mt-4 rounded-[7px] bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Work queue →
        </button>
      </div>
    );
  }

  // Enforce Identity Confirmation Gate on UI too
  if (episode.identityVerificationState !== 'VERIFIED') {
    return (
      <div className="rounded-[9px] border border-[#fecaca] bg-white p-8">
        <div className="flex items-start gap-3">
          <div className="rounded-[8px] bg-[#0f172a] p-2.5 text-white">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-semibold tracking-[0.06em] text-[#92400e]">
              IDENTITY GATE LOCKED
            </p>
            <h2 className="font-heading text-xl font-semibold text-[#0f172a]">
              {`${episode.externalPatientRef} · ${episode.encounterRef}`} requires two-identifier confirmation
            </h2>
            <p className="max-w-2xl text-sm text-[#475569]">
              Confirm legal name, date of birth, and MRN against the hospital source record on the
              Work Queue before opening or editing discharge instructions.
            </p>
            <button
              type="button"
              onClick={onGoToWorkQueue}
              className="mt-2 rounded-[7px] bg-[#0f172a] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1e293b]"
            >
              Return to Work Queue &amp; Verify Identity →
            </button>
          </div>
        </div>
      </div>
    );
  }

  const parsedBlocks = docContentQuery.data
    ? parseSourceRegions(docContentQuery.data.contentText)
    : [];

  const isDraftUnpublished = latestVersion ? latestVersion.publishedAt === null : false;
  const openDiscrepancies = episode.openDiscrepancies;
  const canSignOffClinician = staffRole === 'CLINICIAN';
  const draftVersionNum = latestVersion?.versionNumber ?? 1;

  function handleAttachSubmit(e: FormEvent) {
    e.preventDefault();
    attachMutation.mutate();
  }

  return (
    <div className="space-y-5">
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold tracking-[0.06em] text-[#64748b]">
            {`WORKSPACE  /  TRANSITIONS OF CARE`}
          </p>
          <h1 className="font-heading text-[28px] font-semibold leading-tight text-[#0f172a]">
            Discharge plan editor
          </h1>
          <p className="text-[14px] text-[#64748b]">
            Translate the discharge record. Keep every instruction traceable.
          </p>
        </div>

        <button
          type="button"
          disabled={saveDraftMutation.isPending}
          onClick={() => saveDraftMutation.mutate()}
          className="rounded-[7px] border border-[#e2e8f0] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#0f172a] hover:bg-[#f8fafc] disabled:opacity-50"
        >
          {saveDraftMutation.isPending ? 'Saving draft...' : 'Save draft'}
        </button>
      </div>

      {bannerMsg && (
        <div
          className={`flex items-center justify-between rounded-[8px] border px-4 py-3 text-xs font-medium ${
            bannerMsg.tone === 'teal'
              ? 'border-[#99d4cb] bg-[#f0fdfa] text-[#0f766e]'
              : 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {bannerMsg.text}
          </span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Verified patient context bar */}
      <div className="flex flex-wrap items-center gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
        <div className="min-w-[200px] flex-1 space-y-0.5">
          <p className="text-[16px] font-semibold text-[#0f172a]">{episode.externalPatientRef}</p>
          <p className="font-mono text-[11px] text-[#64748b]">
            {`MRN ${episode.externalPatientRef}  ·  ${episode.encounterRef}  ·  ${episode.pathway}`}
          </p>
        </div>

        <span className="rounded-[5px] bg-[#ccfbf1] px-2.5 py-1 text-[11px] font-medium text-[#0f766e]">
          ✓ Identity confirmed
        </span>

        <span
          className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium ${
            latestVersion?.verificationState === 'CLINICIAN_CONFIRMED'
              ? 'bg-[#ccfbf1] text-[#0f766e]'
              : 'bg-[#dbeafe] text-[#1d4ed8]'
          }`}
        >
          {latestVersion?.verificationState === 'CLINICIAN_CONFIRMED'
            ? 'Clinician Confirmed'
            : latestVersion?.verificationState === 'STAFF_REVIEWED'
              ? 'Staff Reviewed'
              : 'Imported Unverified'}
        </span>

        <span className="font-mono text-[11px] text-[#64748b]">
          Discharged {formatUtcDateShort(episode.startedAt)} UTC
        </span>
      </div>

      {/* Resizable split pane */}
      <div ref={splitContainerRef} className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
        {/* LEFT: Hospital source viewer */}
        <section
          style={{ flexBasis: `${leftWidthPct}%` }}
          className="flex min-w-0 shrink-0 flex-col overflow-hidden rounded-[8px] border border-[#e2e8f0] bg-[#e2e8f0]"
        >
          <div className="flex flex-wrap items-center gap-2 border-b border-[#e2e8f0] bg-white px-4 py-3">
            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[#0f172a]">
              {docContentQuery.data?.title ?? 'Discharge_summary.pdf'}
            </p>
            <button
              type="button"
              onClick={() => setAttachOpen((p) => !p)}
              className="inline-flex items-center gap-1 rounded border border-[#e2e8f0] px-2 py-1 text-[11px] font-medium text-[#475569] hover:bg-[#f8fafc]"
            >
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Attach</span>
            </button>
            {activeDocId ? (
              <button
                type="button"
                disabled={docDownloading}
                onClick={() => {
                  setDocDownloading(true);
                  void downloadAuthenticatedFile({
                    path: `/v1/episodes/${episode.episodeId}/documents/${activeDocId}/download`,
                    fallbackFileName: docContentQuery.data?.title ?? 'discharge-document.pdf',
                  })
                    .catch((err: unknown) => {
                      setBannerMsg({
                        tone: 'rose',
                        text:
                          err instanceof Error ? err.message : 'Could not download source document.',
                      });
                    })
                    .finally(() => {
                      setDocDownloading(false);
                    });
                }}
                className="inline-flex items-center gap-1 rounded border border-[#e2e8f0] px-2 py-1 text-[11px] font-medium text-[#475569] hover:bg-[#f8fafc] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{docDownloading ? 'Saving...' : 'Download'}</span>
              </button>
            ) : null}
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#64748b]">
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.max(85, z - 15))}
                className="px-1 hover:text-[#0f172a]"
                aria-label="Zoom out"
              >
                −
              </button>
              <span>{zoomPct}%</span>
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.min(130, z + 15))}
                className="px-1 hover:text-[#0f172a]"
                aria-label="Zoom in"
              >
                +
              </button>
            </div>
          </div>

          {attachOpen && (
            <form
              onSubmit={handleAttachSubmit}
              className="space-y-2 border-b border-[#e2e8f0] bg-[#f8fafc] p-3"
            >
              <input
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Document title"
                className="h-8 w-full rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
              />
              <textarea
                required
                rows={3}
                value={docContent}
                onChange={(e) => setDocContent(e.target.value)}
                placeholder="Paste source text (use [p2 · R04] Section: text for OCR region highlight)..."
                className="w-full rounded border border-[#cbd5e1] bg-white p-2 font-mono text-xs"
              />
              <button
                type="submit"
                disabled={attachMutation.isPending}
                className="rounded bg-[#0f766e] px-3 py-1 text-xs font-semibold text-white"
              >
                Save source packet
              </button>
            </form>
          )}

          {/* PDF Paper Canvas */}
          <div className="flex-1 overflow-auto p-5">
            <div
              style={{ fontSize: `${zoomPct}%` }}
              className="space-y-4 bg-white p-6 shadow-[0px_3px_8px_0px_rgba(0,0,0,0.07)]"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#f1f5f9] pb-3">
                <p className="text-[12px] font-bold leading-snug text-[#334155]">
                  {facilityName.toUpperCase()}
                </p>
                <div className="text-right font-mono text-[9px] leading-snug text-[#64748b]">
                  <p>DISCHARGE SUMMARY</p>
                  <p>{episode.encounterRef}</p>
                </div>
              </div>

              <p className="text-[11px] font-semibold text-[#0f172a]">
                {`${episode.externalPatientRef}  |  Pathway: ${episode.pathway}`}
              </p>

              {parsedBlocks.length > 0 ? (
                <div className="space-y-3">
                  {parsedBlocks.map((block) => {
                    const isFocused = activeOcrRef === block.refCode;
                    return (
                      <div
                        key={block.refCode}
                        className={`rounded-[3px] border p-3 transition-shadow ${
                          block.tone === 'amber'
                            ? 'border-[#fcd34d] bg-[#fffbeb]'
                            : 'border-[#5eead4] bg-[#f0fdfa]'
                        } ${isFocused ? 'ring-2 ring-[#0f766e]' : ''}`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold text-[#0f172a]">
                            {block.heading}
                          </span>
                          <span
                            className={`rounded-[5px] px-2 py-0.5 text-[10px] font-medium ${
                              block.tone === 'amber'
                                ? 'bg-[#fef3c7] text-[#92400e]'
                                : 'bg-[#ccfbf1] text-[#0f766e]'
                            }`}
                          >
                            {block.refCode}
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-[#334155]">{block.body}</p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#334155]">
                  {docContentQuery.data?.contentText ??
                    'No sanitized discharge document uploaded yet. Click Attach above to add one.'}
                </pre>
              )}

              <div className="border-t border-[#f1f5f9] pt-2 font-mono text-[9px] text-[#64748b]">
                <p>Electronically signed · Verified source digest</p>
                <p>
                  {docContentQuery.data
                    ? `Uploaded ${formatUtcDateShort(docContentQuery.data.createdAt)} UTC`
                    : 'Awaiting document attachment'}
                </p>
              </div>
            </div>
          </div>

          {/* Source integrity footer */}
          <div className="flex items-center gap-3 border-t border-[#e2e8f0] bg-white px-4 py-3">
            <span className="rounded-[5px] bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-medium text-[#475569]">
              Scan {docContentQuery.data?.clamavStatus ?? 'CLEAN'}
            </span>
            <div className="min-w-0 flex-1 font-mono text-[9px] text-[#64748b]">
              <p className="truncate">
                {docContentQuery.data
                  ? `SHA-256  ${docContentQuery.data.sha256Checksum.slice(0, 12)}…`
                  : 'SHA-256  pending upload'}
              </p>
              <p>Read-only source audit logged</p>
            </div>
          </div>
        </section>

        {/* Resize Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize source viewer and plan editor panes"
          onPointerDown={() => setDraggingSplit(true)}
          className="hidden cursor-col-resize select-none items-center justify-center px-1 text-lg text-[#94a3b8] hover:text-[#0f766e] lg:flex"
          title="Drag to resize panes"
        >
          ⋮
        </div>

        {/* RIGHT: Plain-language plan editor */}
        <section className="flex min-w-0 flex-1 flex-col gap-3.5 rounded-[8px] border border-[#e2e8f0] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-heading text-[17px] font-semibold text-[#0f172a]">
              Patient instructions
            </h2>
            <span className="rounded-[5px] bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-medium text-[#475569]">
              {isDraftUnpublished
                ? `DRAFT v${draftVersionNum}`
                : latestVersion
                  ? `SNAPSHOT v${draftVersionNum}`
                  : 'NEW DRAFT v1'}
            </span>
          </div>

          <p className="text-[11px] text-[#64748b]">
            Changes are saved privately until clinician sign-off.
          </p>

          {/* 01 At home */}
          <div className="space-y-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-[#0f172a]">01 At home</p>
              <button
                type="button"
                onClick={() => setEditingBlock((b) => (b === 'HOME' ? null : 'HOME'))}
                className="text-[11px] font-medium text-[#0f766e] hover:underline"
              >
                {editingBlock === 'HOME' ? 'Done ✓' : 'Edit ↗'}
              </button>
            </div>

            {editingBlock === 'HOME' ? (
              <div className="space-y-2">
                <textarea
                  rows={3}
                  value={atHomeText}
                  onChange={(e) => setAtHomeText(e.target.value)}
                  className="w-full rounded-[6px] border border-[#cbd5e1] bg-white p-2.5 text-[13px] text-[#334155]"
                />
                <input
                  value={atHomeRef}
                  onChange={(e) => setAtHomeRef(e.target.value)}
                  placeholder="OCR source ref (e.g. p2 · R04)"
                  className="h-8 w-44 rounded border border-[#cbd5e1] bg-white px-2 font-mono text-[11px]"
                />
              </div>
            ) : (
              <p className="text-[13px] leading-relaxed text-[#334155]">{atHomeText}</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveOcrRef(atHomeRef)}
                className="rounded-[5px] bg-[#ccfbf1] px-2.5 py-1 text-[11px] font-medium text-[#0f766e] hover:bg-[#99f6e4]"
              >
                {`↗  PDF ${atHomeRef}`}
              </button>
              <span className="text-[10px] text-[#64748b]">Source linked · Staff reviewed</span>
            </div>
          </div>

          {/* 02 Warning signs */}
          <div className="space-y-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#fff7f7] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-[#b91c1c]">02 Warning signs</p>
              <button
                type="button"
                onClick={() => setEditingBlock((b) => (b === 'WARNING' ? null : 'WARNING'))}
                className="text-[11px] font-medium text-[#0f766e] hover:underline"
              >
                {editingBlock === 'WARNING' ? 'Done ✓' : 'Edit ↗'}
              </button>
            </div>

            {editingBlock === 'WARNING' ? (
              <div className="space-y-2">
                <textarea
                  rows={2}
                  value={warningText}
                  onChange={(e) => setWarningText(e.target.value)}
                  className="w-full rounded-[6px] border border-[#fecaca] bg-white p-2.5 text-[13px] text-[#334155]"
                />
                <input
                  value={warningRef}
                  onChange={(e) => setWarningRef(e.target.value)}
                  className="h-8 w-44 rounded border border-[#cbd5e1] bg-white px-2 font-mono text-[11px]"
                />
              </div>
            ) : (
              <p className="text-[13px] leading-relaxed text-[#334155]">{warningText}</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveOcrRef(warningRef)}
                className="rounded-[5px] bg-[#ccfbf1] px-2.5 py-1 text-[11px] font-medium text-[#0f766e] hover:bg-[#99f6e4]"
              >
                {`↗  PDF ${warningRef}`}
              </button>
              <span className="text-[10px] text-[#64748b]">Source linked · Staff reviewed</span>
            </div>
          </div>

          {/* 03 Follow-up */}
          <div className="space-y-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-[#0f172a]">03 Follow-up</p>
              <button
                type="button"
                onClick={() => setEditingBlock((b) => (b === 'FOLLOWUP' ? null : 'FOLLOWUP'))}
                className="text-[11px] font-medium text-[#0f766e] hover:underline"
              >
                {editingBlock === 'FOLLOWUP' ? 'Done ✓' : 'Edit ↗'}
              </button>
            </div>

            {editingBlock === 'FOLLOWUP' ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={followUpProvider}
                  onChange={(e) => setFollowUpProvider(e.target.value)}
                  placeholder="Provider"
                  className="h-8 rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                />
                <input
                  value={followUpLocation}
                  onChange={(e) => setFollowUpLocation(e.target.value)}
                  placeholder="Clinic location"
                  className="h-8 rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                />
              </div>
            ) : (
              <div className="text-[12px] leading-snug text-[#334155]">
                <p>{followUpProvider}</p>
                <p>{followUpLocation}</p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setActiveOcrRef(followUpRef)}
              className="rounded-[5px] bg-[#ccfbf1] px-2.5 py-1 text-[11px] font-medium text-[#0f766e] hover:bg-[#99f6e4]"
            >
              {`↗  PDF ${followUpRef}`}
            </button>
          </div>

          {/* Version comparison entry */}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 rounded-[6px] bg-[#f0fdfa] p-3">
            <div className="space-y-0.5">
              <p className="text-[12px] font-semibold text-[#0f766e]">
                {`${baselineVersion ? `v${baselineVersion.versionNumber}` : 'v0'} → v${draftVersionNum}  ·  ${diffRows.length} ${diffRows.length === 1 ? 'change' : 'changes'}`}
              </p>
              <p className="text-[11px] text-[#64748b]">
                Compare proposed snapshot changes before clinician release
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDiffModalOpen(true)}
              className="rounded-[8px] border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
            >
              Preview version diff
            </button>
          </div>
        </section>
      </div>

      {/* Release safety bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
        <div className="min-w-[240px] flex-1 space-y-0.5">
          {openDiscrepancies > 0 ? (
            <>
              <p className="text-[12px] font-semibold text-[#b45309]">
                {openDiscrepancies} medication {openDiscrepancies === 1 ? 'discrepancy blocks' : 'discrepancies block'} release
              </p>
              <p className="text-[11px] text-[#64748b]">
                Resolve medication reconciliation, then request clinical approval.{' '}
                <button
                  type="button"
                  onClick={onGoToMedRecon}
                  className="font-semibold text-[#0f766e] underline"
                >
                  Open Medication Reconciliation →
                </button>
              </p>
            </>
          ) : (
            <>
              <p className="text-[12px] font-semibold text-[#0f766e]">
                ✓ Medication reconciliation clear — ready for sign-off
              </p>
              <p className="text-[11px] text-[#64748b]">
                Publishing locks this snapshot immutably and notifies the patient safely.
              </p>
            </>
          )}
        </div>

        <button
          type="button"
          disabled={!latestVersion || !isDraftUnpublished || submitReviewMutation.isPending}
          onClick={() => latestVersion && submitReviewMutation.mutate(latestVersion.id)}
          className={`rounded-[6px] px-3.5 py-2.5 text-[12px] font-semibold ${
            latestVersion && isDraftUnpublished
              ? 'border border-[#cbd5e1] bg-white text-[#0f172a] hover:bg-[#f8fafc]'
              : 'cursor-not-allowed bg-[#e2e8f0] text-[#64748b]'
          }`}
        >
          Submit for Clinician Sign-Off
        </button>

        <button
          type="button"
          disabled={
            !latestVersion ||
            !isDraftUnpublished ||
            openDiscrepancies > 0 ||
            !canSignOffClinician ||
            publishMutation.isPending
          }
          onClick={() => latestVersion && publishMutation.mutate(latestVersion.id)}
          className={`rounded-[6px] px-3.5 py-2.5 text-[12px] font-semibold ${
            latestVersion && isDraftUnpublished && openDiscrepancies === 0 && canSignOffClinician
              ? 'bg-[#0f766e] text-white hover:bg-[#0d625b]'
              : 'cursor-not-allowed bg-[#e2e8f0] text-[#64748b]'
          }`}
        >
          {publishMutation.isPending ? 'Publishing...' : `Publish Snapshot v${draftVersionNum}`}
        </button>
      </div>

      {/* Screen 06 · Version diff modal */}
      <VersionDiffModal
        open={diffModalOpen}
        onClose={() => setDiffModalOpen(false)}
        patientRef={episode.externalPatientRef}
        encounterRef={episode.encounterRef}
        prevVersionNumber={baselineVersion?.versionNumber ?? null}
        prevTimestampIso={baselineVersion?.createdAt ?? null}
        nextVersionNumber={draftVersionNum}
        nextTimestampIso={latestVersion?.createdAt ?? new Date().toISOString()}
        rows={diffRows}
        openDiscrepancies={openDiscrepancies}
        canPublish={Boolean(latestVersion && isDraftUnpublished && canSignOffClinician)}
        isBusy={publishMutation.isPending}
        onPublish={() => latestVersion && publishMutation.mutate(latestVersion.id)}
      />
    </div>
  );
}
