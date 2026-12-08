'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus } from 'lucide-react';
import type { MedicationBucket, MedicationReconciliationAction } from '@wellnest/validation';
import { wellnestApi } from '@/lib/api-client';
import { makeIdempotencyKey } from '@/lib/patient-portal-queries';
import { formatUtcDateShort, formatUtcTimeOnly, type ConsoleEpisodeItem } from './console-types';

interface MedReconWorkspaceProps {
  readonly episode: ConsoleEpisodeItem | null;
  readonly staffName: string;
  readonly staffRole: string;
  readonly onGoToWorkQueue: () => void;
  readonly onViewSourceRecord: () => void;
}

const ACTIONS: readonly { value: MedicationReconciliationAction; label: string }[] = [
  { value: 'CONTINUE', label: 'Continue' },
  { value: 'MODIFY', label: 'Modify' },
  { value: 'STOP', label: 'Stop' },
  { value: 'NEW', label: 'New' },
];

export function MedReconWorkspace({
  episode,
  staffName,
  staffRole,
  onGoToWorkQueue,
  onViewSourceRecord,
}: MedReconWorkspaceProps) {
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [bucket, setBucket] = useState<MedicationBucket>('DISCHARGE');
  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medFrequency, setMedFrequency] = useState('');
  const [rawSourceText, setRawSourceText] = useState('');
  const [noteByDisc, setNoteByDisc] = useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = useState<{ tone: 'teal' | 'rose'; text: string } | null>(null);

  const medsQuery = useQuery({
    queryKey: ['clinician-meds', episode?.episodeId, episode?.latestVersionId],
    enabled: Boolean(episode),
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/episodes/{id}/medications', {
        params: {
          path: { id: episode!.episodeId },
          ...(episode?.latestVersionId ? { query: { versionId: episode.latestVersionId } } : {}),
        },
      });
      if (error || !data) throw new Error('Could not load medications.');
      return data;
    },
  });

  const addMedMutation = useMutation({
    mutationFn: async () => {
      if (!episode?.latestVersionId) {
        throw new Error('Save a care plan draft before adding medications.');
      }
      const { error } = await wellnestApi.POST('/v1/clinician/plans/{versionId}/medications', {
        params: { path: { versionId: episode.latestVersionId } },
        body: {
          listBucket: bucket,
          rawSourceText: rawSourceText.trim() || `${medName.trim()} ${medDose.trim()}`,
          structuredFields: {
            name: medName.trim(),
            ...(medDose.trim() ? { dose: medDose.trim() } : {}),
            ...(medFrequency.trim() ? { frequency: medFrequency.trim() } : {}),
          },
        },
      });
      if (error) {
        throw new Error((error as { message?: string })?.message ?? 'Failed to add medication.');
      }
    },
    onSuccess: () => {
      setAddOpen(false);
      setMedName('');
      setMedDose('');
      setMedFrequency('');
      setRawSourceText('');
      setStatusMsg({ tone: 'teal', text: 'Medication added and discrepancy scan updated.' });
      void queryClient.invalidateQueries({ queryKey: ['clinician-meds', episode?.episodeId] });
      void queryClient.invalidateQueries({ queryKey: ['clinician-episodes'] });
    },
    onError: (err: Error) => setStatusMsg({ tone: 'rose', text: err.message }),
  });

  const resolveDiscrepancyMutation = useMutation({
    mutationFn: async (params: {
      id: string;
      action: MedicationReconciliationAction;
      note: string;
    }) => {
      const { error } = await wellnestApi.POST(
        '/v1/clinician/discrepancies/{discrepancyId}/resolve',
        {
          params: { path: { discrepancyId: params.id } },
          body: {
            reconciliationAction: params.action,
            resolutionNote: params.note,
          },
        },
      );
      if (error) {
        throw new Error((error as { message?: string })?.message ?? 'Resolution failed.');
      }
    },
    onSuccess: () => {
      setStatusMsg({
        tone: 'teal',
        text: 'Pharmacist decision recorded and reconciled final list updated.',
      });
      void queryClient.invalidateQueries({ queryKey: ['clinician-meds', episode?.episodeId] });
      void queryClient.invalidateQueries({ queryKey: ['clinician-episodes'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
    onError: (err: Error) => setStatusMsg({ tone: 'rose', text: err.message }),
  });

  const batchVerifyMutation = useMutation({
    mutationFn: async (unverifiedIds: string[]) => {
      for (const medId of unverifiedIds) {
        const { error } = await wellnestApi.POST('/v1/clinician/medications/{medId}/verify', {
          params: { path: { medId } },
        });
        if (error) {
          throw new Error(
            (error as { message?: string })?.message ?? 'Could not verify medication entry.',
          );
        }
      }
    },
    onSuccess: () => {
      setStatusMsg({
        tone: 'teal',
        text: 'Pharmacist / clinician sign-off timestamp recorded.',
      });
      void queryClient.invalidateQueries({ queryKey: ['clinician-meds', episode?.episodeId] });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
    onError: (err: Error) => setStatusMsg({ tone: 'rose', text: err.message }),
  });

  const publishPlanMutation = useMutation({
    mutationFn: async (draftId: string) => {
      const { data, error } = await wellnestApi.POST('/v1/clinician/plans/{draftId}/publish', {
        params: { path: { draftId } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Could not publish snapshot.');
      }
      return data;
    },
    onSuccess: (pub) => {
      setStatusMsg({
        tone: 'teal',
        text: `Published reconciled medication list on Snapshot v${pub.versionNumber}.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['clinician-episodes'] });
      void queryClient.invalidateQueries({ queryKey: ['clinician-meds', episode?.episodeId] });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
    onError: (err: Error) => setStatusMsg({ tone: 'rose', text: err.message }),
  });

  if (!episode) {
    return (
      <div className="rounded-[9px] border border-[#e2e8f0] bg-white p-8 text-center">
        <p className="font-heading text-lg font-semibold text-[#0f172a]">
          Select an encounter to review medications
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

  const statements = medsQuery.data?.statements ?? [];
  const discrepancies = medsQuery.data?.discrepancies ?? [];
  const homeMeds = statements.filter((s) => s.listBucket === 'HOME');
  const dischargeMeds = statements.filter((s) => s.listBucket === 'DISCHARGE');
  const reconciledMeds = statements.filter((s) => s.listBucket === 'RECONCILED');
  const openDiscrepancies = discrepancies.filter((d) => d.resolutionState === 'OPEN');
  const unverifiedReconciledIds = statements
    .filter((s) => s.verificationState !== 'VERIFIED')
    .map((s) => s.id);

  const canSignOff = staffRole === 'CLINICIAN' || staffRole === 'PHARMACIST';
  const isDraftPending = episode.latestDraftPendingPublish;
  const isIdentityConfirmed = episode.identityVerificationState === 'VERIFIED';

  function handleAddMed(e: FormEvent) {
    e.preventDefault();
    addMedMutation.mutate();
  }

  return (
    <div className="space-y-5">
      {/* Heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold tracking-[0.06em] text-[#64748b]">
            {`WORKSPACE  /  TRANSITIONS OF CARE`}
          </p>
          <h1 className="font-heading text-[28px] font-semibold leading-tight text-[#0f172a]">
            Medication reconciliation
          </h1>
          <p className="text-[14px] text-[#64748b]">
            Resolve every discrepancy before the final list can be published.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isDraftPending && (
            <button
              type="button"
              onClick={() => setAddOpen((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-[13px] font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add statement</span>
            </button>
          )}
          <button
            type="button"
            onClick={onViewSourceRecord}
            className="rounded-[7px] border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-[13px] font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
          >
            View source record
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
          <button type="button" onClick={() => setStatusMsg(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Medication patient context */}
      <div className="flex flex-wrap items-center gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
        <div className="min-w-[220px] flex-1 space-y-0.5">
          <p className="text-[16px] font-semibold text-[#0f172a]">{episode.externalPatientRef}</p>
          <p className="font-mono text-[11px] text-[#64748b]">
            {`MRN ${episode.externalPatientRef} · ${episode.encounterRef} · Plan v${episode.latestVersionNumber ?? 1}`}
          </p>
        </div>

        <span
          className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium ${
            isIdentityConfirmed ? 'bg-[#ccfbf1] text-[#0f766e]' : 'bg-[#fef3c7] text-[#92400e]'
          }`}
        >
          {isIdentityConfirmed ? '✓ Identity confirmed' : 'Identity pending confirmation'}
        </span>

        <span className="rounded-[5px] bg-[#fff1f2] px-2.5 py-1 text-[11px] font-medium text-[#be123c]">
          Allergy verification required at dispensing
        </span>

        <span className="rounded-[5px] bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-medium text-[#475569]">
          {episode.pathway}
        </span>
      </div>

      {/* Inline Add Medication Statement form */}
      {addOpen && isDraftPending && (
        <form
          onSubmit={handleAddMed}
          className="grid gap-3 rounded-[8px] border border-[#e2e8f0] bg-white p-4 sm:grid-cols-6"
        >
          <select
            value={bucket}
            onChange={(e) => setBucket(e.target.value as MedicationBucket)}
            className="h-9 rounded-[6px] border border-[#cbd5e1] px-2.5 text-xs"
          >
            <option value="HOME">01 Home Meds</option>
            <option value="DISCHARGE">02 Discharge Meds</option>
            <option value="RECONCILED">03 Reconciled List</option>
          </select>
          <input
            required
            value={medName}
            onChange={(e) => setMedName(e.target.value)}
            placeholder="Drug name (e.g. Furosemide)"
            className="h-9 rounded-[6px] border border-[#cbd5e1] px-2.5 text-xs"
          />
          <input
            value={medDose}
            onChange={(e) => setMedDose(e.target.value)}
            placeholder="Dose (e.g. 40 mg)"
            className="h-9 rounded-[6px] border border-[#cbd5e1] px-2.5 text-xs"
          />
          <input
            value={medFrequency}
            onChange={(e) => setMedFrequency(e.target.value)}
            placeholder="Frequency (e.g. once daily)"
            className="h-9 rounded-[6px] border border-[#cbd5e1] px-2.5 text-xs"
          />
          <input
            value={rawSourceText}
            onChange={(e) => setRawSourceText(e.target.value)}
            placeholder="Source ref (e.g. PDF p2 · R06)"
            className="h-9 rounded-[6px] border border-[#cbd5e1] px-2.5 text-xs"
          />
          <button
            type="submit"
            disabled={addMedMutation.isPending}
            className="h-9 rounded-[6px] bg-[#0f766e] px-3 text-xs font-semibold text-white hover:bg-[#0d625b]"
          >
            {addMedMutation.isPending ? 'Saving...' : 'Save Statement'}
          </button>
        </form>
      )}

      {/* Unresolved safety discrepancies */}
      {openDiscrepancies.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {openDiscrepancies.map((disc, idx) => {
            const isOmitted = disc.discrepancyType.includes('OMITTED');
            const homeMed = homeMeds.find((m) => m.id === disc.homeStatementId);
            const dischMed = dischargeMeds.find((m) => m.id === disc.dischargeStatementId);
            const medLabel =
              dischMed?.structuredFields.name ?? homeMed?.structuredFields.name ?? 'Medication';

            return (
              <div
                key={disc.id}
                className={`space-y-1 rounded-[8px] border p-3.5 ${
                  isOmitted
                    ? 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]'
                    : 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]'
                }`}
              >
                <p className="text-[11px] font-semibold">
                  {`${String(idx + 1).padStart(2, '0')}  ${disc.discrepancyType.replaceAll('_', ' ')}`}
                </p>
                <p className="text-[12px] font-medium">
                  {isOmitted
                    ? `${medLabel} (${homeMed?.structuredFields.dose ?? ''}) is absent from the discharge list. Resolve intent.`
                    : `${medLabel}: home ${homeMed?.structuredFields.dose ?? '—'} → discharge ${dischMed?.structuredFields.dose ?? '—'}. Confirm intent.`}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Three-bucket reconciliation */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* 01 Home Meds */}
        <section className="flex flex-col gap-3 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
          <div className="flex items-center gap-2.5">
            <span className="rounded-[5px] bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-medium text-[#475569]">
              01
            </span>
            <h2 className="font-heading text-[16px] font-semibold text-[#0f172a]">Home Meds</h2>
          </div>
          <p className="text-[10px] text-[#64748b]">
            Patient-reported · verified with dispensing history
          </p>

          {homeMeds.length === 0 ? (
            <p className="rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-xs text-[#64748b]">
              No home medications documented.
            </p>
          ) : (
            homeMeds.map((med) => {
              const linkedOpen = openDiscrepancies.find((d) => d.homeStatementId === med.id);
              const isOmission = linkedOpen?.discrepancyType.includes('OMITTED');
              return (
                <div
                  key={med.id}
                  className={`space-y-1.5 rounded-[8px] border p-3.5 ${
                    linkedOpen
                      ? isOmission
                        ? 'border-[#fde68a] bg-[#fffbeb]'
                        : 'border-[#fecaca] bg-[#fef2f2]'
                      : 'border-[#e2e8f0] bg-[#f8fafc]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[14px] font-semibold text-[#0f172a]">
                      {med.structuredFields.name}
                    </p>
                    <span
                      className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium ${
                        linkedOpen
                          ? isOmission
                            ? 'bg-[#fef3c7] text-[#92400e]'
                            : 'bg-[#fee2e2] text-[#b91c1c]'
                          : 'bg-[#e2e8f0] text-[#64748b]'
                      }`}
                    >
                      {linkedOpen ? (isOmission ? 'On home list' : 'Prior dose') : 'Matched'}
                    </span>
                  </div>
                  <p className="font-mono text-[12px] font-medium text-[#0f172a]">
                    {[
                      med.structuredFields.dose ?? med.structuredFields.strength,
                      med.structuredFields.route,
                      med.structuredFields.frequency,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Details unconfirmed'}
                  </p>
                  <p className="text-[10px] text-[#64748b]">{med.rawSourceText}</p>
                </div>
              );
            })
          )}

          <div className="mt-auto space-y-1 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
            <p className="text-[12px] font-medium text-[#0f172a]">
              {homeMeds.length} home {homeMeds.length === 1 ? 'medication' : 'medications'} recorded
            </p>
            <p className="font-mono text-[10px] text-[#64748b]">
              Reviewed for {episode.encounterRef}
            </p>
          </div>
        </section>

        {/* 02 Discharge Meds */}
        <section className="flex flex-col gap-3 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
          <div className="flex items-center gap-2.5">
            <span className="rounded-[5px] bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-medium text-[#475569]">
              02
            </span>
            <h2 className="font-heading text-[16px] font-semibold text-[#0f172a]">
              Discharge Meds
            </h2>
          </div>
          <p className="text-[10px] text-[#64748b]">Source discharge orders · OCR linked</p>

          {dischargeMeds.length === 0 && !openDiscrepancies.some((d) => !d.dischargeStatementId) ? (
            <p className="rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-xs text-[#64748b]">
              No discharge medication entries yet.
            </p>
          ) : (
            <>
              {dischargeMeds.map((med) => {
                const hasConflict = openDiscrepancies.some((d) => d.dischargeStatementId === med.id);
                return (
                  <div
                    key={med.id}
                    className={`space-y-1.5 rounded-[8px] border p-3.5 ${
                      hasConflict
                        ? 'border-[#fecaca] bg-[#fef2f2]'
                        : 'border-[#e2e8f0] bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[14px] font-semibold text-[#0f172a]">
                        {med.structuredFields.name}
                      </p>
                      <span
                        className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium ${
                          hasConflict
                            ? 'bg-[#fee2e2] text-[#b91c1c]'
                            : 'bg-[#e2e8f0] text-[#64748b]'
                        }`}
                      >
                        {hasConflict ? 'Dose changed' : 'Matched'}
                      </span>
                    </div>
                    <p className="font-mono text-[12px] font-medium text-[#0f172a]">
                      {[
                        med.structuredFields.dose ?? med.structuredFields.strength,
                        med.structuredFields.route,
                        med.structuredFields.frequency,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'See source text'}
                    </p>
                    <p className="text-[10px] text-[#64748b]">↗ {med.rawSourceText}</p>
                  </div>
                );
              })}

              {openDiscrepancies
                .filter((d) => !d.dischargeStatementId && d.homeStatementId)
                .map((omitted) => {
                  const homeMed = homeMeds.find((h) => h.id === omitted.homeStatementId);
                  if (!homeMed) return null;
                  return (
                    <div
                      key={omitted.id}
                      className="space-y-1.5 rounded-[8px] border border-[#fde68a] bg-[#fffbeb] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[14px] font-semibold text-[#0f172a]">
                          {homeMed.structuredFields.name}
                        </p>
                        <span className="rounded-[5px] bg-[#fef3c7] px-2.5 py-1 text-[11px] font-medium text-[#92400e]">
                          Missing
                        </span>
                      </div>
                      <p className="font-mono text-[12px] font-medium text-[#0f172a]">
                        Not on discharge list
                      </p>
                      <p className="text-[10px] text-[#64748b]">No matching source region found</p>
                      <p className="text-[10px] font-semibold text-[#92400e]">
                        Omission is not a stop order.
                      </p>
                    </div>
                  );
                })}
            </>
          )}
        </section>

        {/* 03 Reconciled Final List */}
        <section className="flex flex-col gap-3 rounded-[8px] border border-[#99d4cb] bg-white p-4">
          <div className="flex items-center gap-2.5">
            <span className="rounded-[5px] bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-medium text-[#475569]">
              03
            </span>
            <h2 className="font-heading text-[16px] font-semibold text-[#0f172a]">
              Reconciled Final List
            </h2>
          </div>
          <p className="text-[10px] text-[#64748b]">
            {reconciledMeds.length} resolved · {openDiscrepancies.length} pharmacist decisions
            required
          </p>

          {/* Open Discrepancies needing explicit action */}
          {openDiscrepancies.map((disc) => {
            const linkedMed =
              dischargeMeds.find((m) => m.id === disc.dischargeStatementId) ??
              homeMeds.find((m) => m.id === disc.homeStatementId);
            const medLabel = linkedMed?.structuredFields.name ?? 'Discrepancy Item';
            const isOmitted = disc.discrepancyType.includes('OMITTED');

            return (
              <div
                key={disc.id}
                className={`space-y-2 rounded-[8px] border border-[#e2e8f0] p-3 ${
                  isOmitted ? 'bg-[#fffbeb]' : 'bg-[#fff7f7]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[#0f172a]">{medLabel}</p>
                  <span className="text-[10px] font-semibold text-[#b45309]">! Required</span>
                </div>
                <p className="font-mono text-[11px] font-medium text-[#0f172a]">
                  {linkedMed?.structuredFields.dose ?? 'Dose conflict / omission'} ·{' '}
                  {linkedMed?.structuredFields.frequency ?? 'daily'}
                </p>
                <input
                  value={
                    noteByDisc[disc.id] ?? 'Confirmed clinically with discharging physician.'
                  }
                  onChange={(e) => setNoteByDisc((p) => ({ ...p, [disc.id]: e.target.value }))}
                  aria-label={`Pharmacist resolution rationale for ${medLabel}`}
                  className="h-7 w-full rounded border border-[#cbd5e1] bg-white px-2 text-[10px] text-[#334155]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {ACTIONS.map((act) => (
                    <button
                      key={act.value}
                      type="button"
                      disabled={!canSignOff || resolveDiscrepancyMutation.isPending}
                      onClick={() =>
                        resolveDiscrepancyMutation.mutate({
                          id: disc.id,
                          action: act.value,
                          note:
                            noteByDisc[disc.id]?.trim() ||
                            'Confirmed clinically with discharging physician.',
                        })
                      }
                      className="rounded-[4px] border border-[#cbd5e1] bg-white px-2 py-1 text-[10px] font-medium text-[#475569] hover:border-[#0f766e] hover:text-[#0f766e] disabled:opacity-50"
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Verified reconciled entries */}
          {reconciledMeds.map((med) => (
            <div
              key={med.id}
              className="space-y-2 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-[#0f172a]">
                  {med.structuredFields.name}
                </p>
                <span className="text-[10px] font-semibold text-[#0f766e]">
                  {med.verificationState === 'VERIFIED' ? '✓ Resolved' : '! Pending verify'}
                </span>
              </div>
              <p className="font-mono text-[11px] font-medium text-[#0f172a]">
                {[
                  med.structuredFields.dose ?? med.structuredFields.strength,
                  med.structuredFields.route,
                  med.structuredFields.frequency,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <p className="text-[10px] text-[#64748b]">
                {med.verifierName ?? staffName} ·{' '}
                {med.verifiedAt ? `${formatUtcTimeOnly(med.verifiedAt)} UTC` : 'Pending timestamp'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ACTIONS.map((act) => {
                  const isActiveAction = med.reconciliationAction === act.value;
                  return (
                    <span
                      key={act.value}
                      className={`rounded-[4px] border px-2 py-1 text-[10px] font-medium ${
                        isActiveAction
                          ? 'border-[#0f766e] bg-[#0f766e] text-white'
                          : 'border-[#cbd5e1] bg-white text-[#475569]'
                      }`}
                    >
                      {act.label}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      </div>

      {/* Mandatory pharmacist verifier sign-off */}
      <div className="flex flex-wrap items-center gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
        <div className="min-w-[240px] flex-1 space-y-1">
          <p className="text-[13px] font-semibold text-[#0f172a]">Verifier Sign-Off *</p>
          <p className="font-mono text-[11px] text-[#64748b]">
            {`${staffName} · Timestamp: ${
              unverifiedReconciledIds.length === 0 && openDiscrepancies.length === 0
                ? formatUtcDateShort(new Date().toISOString()) + ' UTC'
                : '— (pending sign-off)'
            }`}
          </p>
          <p className="text-[11px] text-[#64748b]">
            Resolve all discrepancies and attest to the complete reconciled medication list.
          </p>
        </div>

        <span
          className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium ${
            openDiscrepancies.length > 0
              ? 'bg-[#fef3c7] text-[#92400e]'
              : 'bg-[#ccfbf1] text-[#0f766e]'
          }`}
        >
          {openDiscrepancies.length > 0 ? `${openDiscrepancies.length} unresolved` : '0 unresolved'}
        </span>

        <button
          type="button"
          disabled={
            !canSignOff ||
            !isDraftPending ||
            unverifiedReconciledIds.length === 0 ||
            batchVerifyMutation.isPending
          }
          onClick={() => batchVerifyMutation.mutate(unverifiedReconciledIds)}
          className={`rounded-[8px] border px-3 py-2.5 text-[12px] font-semibold ${
            canSignOff && isDraftPending && unverifiedReconciledIds.length > 0
              ? 'border-[#0f766e] bg-white text-[#0f766e] hover:bg-[#f0fdfa]'
              : 'cursor-not-allowed border-[#e2e8f0] bg-[#e2e8f0] text-[#64748b]'
          }`}
        >
          {batchVerifyMutation.isPending ? 'Signing...' : 'Sign & timestamp'}
        </button>

        <button
          type="button"
          disabled={
            staffRole !== 'CLINICIAN' ||
            !episode.latestVersionId ||
            !isDraftPending ||
            openDiscrepancies.length > 0 ||
            publishPlanMutation.isPending
          }
          onClick={() =>
            episode.latestVersionId && publishPlanMutation.mutate(episode.latestVersionId)
          }
          className={`rounded-[8px] px-3 py-2.5 text-[12px] font-semibold ${
            staffRole === 'CLINICIAN' && isDraftPending && openDiscrepancies.length === 0
              ? 'bg-[#0f766e] text-white hover:bg-[#0d625b]'
              : 'cursor-not-allowed bg-[#e2e8f0] text-[#64748b]'
          }`}
        >
          {publishPlanMutation.isPending ? 'Publishing...' : 'Publish final medication list'}
        </button>
      </div>
    </div>
  );
}
