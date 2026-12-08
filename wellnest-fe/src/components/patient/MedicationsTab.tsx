'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, FileText, Lock, MessageSquare, Pill } from 'lucide-react';
import { ProvenanceBanner } from '@/components/patient/ProvenanceBanner';
import { wellnestApi } from '@/lib/api-client';
import {
  ForbiddenScopeError,
  makeIdempotencyKey,
  useEpisodeCarePlanQuery,
  useEpisodeMedicationsQuery,
  usePersonalRoutinesQuery,
} from '@/lib/patient-portal-queries';

export function MedicationsTab({ selectedEpisodeId }: { selectedEpisodeId: string | null }) {
  const queryClient = useQueryClient();
  const carePlanQuery = useEpisodeCarePlanQuery(selectedEpisodeId);
  const medsQuery = useEpisodeMedicationsQuery(selectedEpisodeId);
  const personalQuery = usePersonalRoutinesQuery(true);

  const [reportingMedId, setReportingMedId] = useState<string | null>(null);
  const [issueNote, setIssueNote] = useState('');
  const [reportedBanner, setReportedBanner] = useState<string | null>(null);

  const reportMutation = useMutation({
    mutationFn: async (params: { medId: string; note: string }) => {
      const { data, error } = await wellnestApi.POST(
        '/v1/episodes/{id}/medications/{medId}/report-issue',
        {
          params: { path: { id: selectedEpisodeId!, medId: params.medId } },
          headers: { 'Idempotency-Key': makeIdempotencyKey() },
          body: { note: params.note.trim() },
        },
      );
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Failed to report issue.');
      }
      return data;
    },
    onSuccess: () => {
      setReportingMedId(null);
      setIssueNote('');
      setReportedBanner(
        'Issue logged for pharmacy & clinical review. Do not change doses based on app messages alone.',
      );
      void queryClient.invalidateQueries({ queryKey: ['episode-tasks', selectedEpisodeId] });
    },
  });

  const personalLogMutation = useMutation({
    mutationFn: async (params: { id: string; status: 'TAKEN' | 'SNOOZED' }) => {
      const { error } = await wellnestApi.POST('/v1/personal/routines/{id}/logs', {
        params: { path: { id: params.id } },
        body: {
          status: params.status,
          scheduledForIso: new Date().toISOString(),
          ...(params.status === 'SNOOZED' ? { snoozeMinutes: 15 } : {}),
        },
      });
      if (error) throw new Error('Could not log personal medication.');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['personal-routines'] }),
  });

  const personalMeds = (personalQuery.data?.items ?? []).filter((i) => i.kind === 'MEDICINE');
  const statements = medsQuery.data?.statements ?? [];
  const confirmedMeds = statements.filter((m) => m.verificationState === 'VERIFIED');
  const needsReviewMeds = statements.filter((m) => m.verificationState !== 'VERIFIED');
  const isScopeExcluded = medsQuery.error instanceof ForbiddenScopeError;

  function submitIssueReport(e: FormEvent, medId: string) {
    e.preventDefault();
    reportMutation.mutate({ medId, note: issueNote });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <p className="text-[12px] font-semibold tracking-wider text-[#0F766E]">
          MEDICATION CLARITY
        </p>
        <h1 className="font-heading text-[32px] font-bold text-[#0F4C5C]">
          Know exactly what you’re taking
        </h1>
        <p className="text-[16px] text-[#526570]">
          Original instructions, clear sources and no guesswork.
        </p>
      </div>

      {selectedEpisodeId && carePlanQuery.data?.currentVersion && (
        <div className="flex items-center gap-3 rounded-[8px] bg-[#EFF3F6] p-4 text-[14px] font-semibold text-[#526570]">
          <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            For your {carePlanQuery.data.episode.pathway} episode · Care plan v
            {carePlanQuery.data.currentVersion.versionNumber}
          </span>
        </div>
      )}

      {reportedBanner && (
        <div className="rounded-[10px] border border-[#0F766E]/30 bg-[#EDF7F5] p-3.5 text-sm font-medium text-[#0F766E]">
          {reportedBanner}
        </div>
      )}

      {isScopeExcluded && (
        <div className="flex items-start gap-3 rounded-[12px] border border-[#DCE5E9] bg-white p-6 text-sm text-[#526570]">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#0F4C5C]" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#0F4C5C]">
              Hospital Medications Excluded by Caregiver Settings
            </p>
            <p className="mt-1">
              The patient excluded medication permissions from your current caregiver access grant.
            </p>
          </div>
        </div>
      )}

      {selectedEpisodeId && !isScopeExcluded && statements.length > 0 && (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {confirmedMeds.map((med) => (
              <article
                key={med.id}
                className="space-y-5 rounded-[12px] border border-[#DCE5E9] bg-white p-6"
              >
                <div className="flex items-center gap-3.5">
                  <div className="rounded-[10px] bg-[#EDF7F5] p-3 text-[#0F766E]">
                    <Pill className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-heading text-[24px] font-bold text-[#0F4C5C]">
                      {med.structuredFields.name}
                    </h2>
                    <p className="text-[15px] text-[#526570]">
                      {[med.structuredFields.strength, med.structuredFields.route]
                        .filter(Boolean)
                        .join(' · ') || 'Clinician-confirmed discharge medication'}
                    </p>
                  </div>
                </div>

                <ProvenanceBanner kind="CONFIRMED" />

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <p className="text-[12px] font-semibold text-[#526570]">DOSE</p>
                    <p className="text-[15px] font-semibold text-[#18343D]">
                      {med.structuredFields.dose || 'As instructed'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#526570]">FREQUENCY</p>
                    <p className="text-[15px] font-semibold text-[#18343D]">
                      {med.structuredFields.frequency || 'Per schedule'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#526570]">TIMING</p>
                    <p className="text-[15px] font-semibold text-[#18343D]">
                      {med.structuredFields.duration || 'See text'}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 rounded-[8px] bg-[#F8FAFC] p-4">
                  <p className="text-[12px] font-semibold text-[#526570]">EXACT SUPPLIED TEXT</p>
                  <p className="text-[17px] leading-relaxed text-[#18343D]">
                    &ldquo;{med.rawSourceText}&rdquo;
                  </p>
                </div>

                <div className="flex items-start gap-2 text-[13px] text-[#526570]">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p>Confirmed by {med.verifierName ?? 'Care Team'}</p>
                    <p>
                      Discharge medication list · v{medsQuery.data?.versionNumber ?? 1}
                    </p>
                  </div>
                </div>

                <div className="h-px w-full bg-[#DCE5E9]" />

                {reportingMedId === med.id ? (
                  <form onSubmit={(e) => submitIssueReport(e, med.id)} className="space-y-2.5">
                    <textarea
                      required
                      minLength={5}
                      rows={2}
                      value={issueNote}
                      onChange={(e) => setIssueNote(e.target.value)}
                      placeholder="Describe the mismatch you noticed (dose, drug name, or timing)..."
                      className="w-full rounded-lg border border-[#A2B3C0] p-2.5 text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={reportMutation.isPending}
                        className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white"
                      >
                        Send report
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportingMedId(null)}
                        className="rounded-lg border border-[#DCE5E9] px-3 py-2 text-xs font-semibold text-[#526570]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setReportingMedId(med.id);
                        setIssueNote('');
                      }}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-[#71868F] bg-white px-4 py-2 text-[15px] font-semibold text-[#0F4C5C] hover:bg-[#F8FAFC]"
                    >
                      <MessageSquare className="h-4 w-4" aria-hidden="true" />
                      <span>Something looks wrong?</span>
                    </button>
                    <p className="text-[13px] text-[#526570]">
                      Report a mismatch to your clinic. Do not change a dose based on an app message
                      alone.
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>

          <div className="space-y-4 lg:col-span-5">
            {needsReviewMeds.map((med) => (
              <article
                key={med.id}
                className="space-y-4 rounded-[12px] border border-[#E8C78B] bg-white p-6"
              >
                <div>
                  <h3 className="font-heading text-[22px] font-bold text-[#0F4C5C]">
                    {med.structuredFields.name}
                  </h3>
                  <p className="text-[15px] text-[#526570]">
                    From an {med.listBucket.toLowerCase()} record
                  </p>
                </div>

                <ProvenanceBanner kind="NEEDS_REVIEW" />

                <div className="space-y-1.5 rounded-[8px] bg-[#FFF6E6] p-4">
                  <p className="text-[12px] font-semibold text-[#885217]">EXACT SUPPLIED TEXT</p>
                  <p className="text-[17px] text-[#18343D]">&ldquo;{med.rawSourceText}&rdquo;</p>
                </div>

                <p className="text-[15px] text-[#18343D]">
                  Dose, frequency and timing were not confirmed by the discharge team. Nothing has been
                  inferred.
                </p>

                <p className="text-[15px] font-semibold text-[#885217]">
                  Not reviewed by your care team. Do not use this entry as a dosing instruction.
                </p>

                {reportingMedId === med.id ? (
                  <form onSubmit={(e) => submitIssueReport(e, med.id)} className="space-y-2.5">
                    <textarea
                      required
                      minLength={5}
                      rows={2}
                      value={issueNote}
                      onChange={(e) => setIssueNote(e.target.value)}
                      placeholder="Ask your pharmacist or care team to review this outside medicine..."
                      className="w-full rounded-lg border border-[#E8C78B] p-2.5 text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={reportMutation.isPending}
                        className="rounded-lg bg-[#885217] px-4 py-2 text-xs font-semibold text-white"
                      >
                        Request review
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportingMedId(null)}
                        className="rounded-lg border border-[#DCE5E9] px-3 py-2 text-xs font-semibold text-[#526570]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setReportingMedId(med.id);
                      setIssueNote(`Please review imported home medication: ${med.structuredFields.name}`);
                    }}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] border border-[#71868F] bg-white px-4 py-2.5 text-[15px] font-semibold text-[#0F4C5C] hover:bg-[#F8FAFC]"
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    <span>Request a review</span>
                  </button>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Dual-Mode Personal Medicines section */}
      {personalMeds.length > 0 && (
        <section className="space-y-3 rounded-[12px] border border-[#DCE5E9] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-[20px] font-bold text-[#0F4C5C]">
                My Personal Medicine Reminders
              </h2>
              <p className="text-sm text-[#526570]">
                Self-entered tracker items saved on your account — not verified by a clinic.
              </p>
            </div>
            <div className="sm:w-[270px]">
              <ProvenanceBanner kind="SELF_ENTERED" />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {personalMeds.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#DCE5E9] bg-[#F8FAFC] p-4"
              >
                <div className="space-y-1">
                  <p className="font-semibold text-[#0F4C5C]">{item.title}</p>
                  <p className="text-xs text-[#526570]">
                    {item.doseOrDetail ?? 'Personal reminder'} ·{' '}
                    {item.mealTiming.replaceAll('_', ' ')} · Times:{' '}
                    {item.reminderTimes.join(', ')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => personalLogMutation.mutate({ id: item.id, status: 'TAKEN' })}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#0F766E] px-3 text-xs font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Taken
                  </button>
                  <button
                    type="button"
                    onClick={() => personalLogMutation.mutate({ id: item.id, status: 'SNOOZED' })}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#DCE5E9] bg-white px-3 text-xs font-semibold text-[#526570]"
                  >
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    15m
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Figma Provenance Legend */}
      <section className="space-y-4 rounded-[12px] border border-[#DCE5E9] bg-white p-6">
        <h2 className="font-heading text-[20px] font-bold text-[#0F4C5C]">
          A source you can see. A status you can trust.
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          <div className="space-y-2">
            <ProvenanceBanner kind="CONFIRMED" />
            <p className="text-[15px] text-[#526570]">A named clinician reviewed this instruction.</p>
          </div>
          <div className="space-y-2">
            <ProvenanceBanner kind="NEEDS_REVIEW" />
            <p className="text-[15px] text-[#526570]">An outside record, not a prescribing decision.</p>
          </div>
          <div className="space-y-2">
            <ProvenanceBanner kind="RECEIPT" />
            <p className="text-[15px] text-[#526570]">You read it. This is not a clinical approval.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
