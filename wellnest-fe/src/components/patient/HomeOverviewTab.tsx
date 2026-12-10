'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  MessageSquare,
  Phone,
  Sparkles,
} from 'lucide-react';
import { QUESTION_CATEGORIES, type QuestionCategory } from '@wellnest/validation';
import type { PatientPortalTabId } from '@/components/patient/PatientPortalShell';
import { ProvenanceBanner } from '@/components/patient/ProvenanceBanner';
import { downloadAuthenticatedFile, wellnestApi } from '@/lib/api-client';
import {
  makeIdempotencyKey,
  useEpisodeCarePlanQuery,
  useEpisodeOverviewQuery,
  useEpisodeTasksQuery,
  usePersonalRoutinesQuery,
} from '@/lib/patient-portal-queries';

interface HomeOverviewTabProps {
  firstName: string;
  selectedEpisodeId: string | null;
  onNavigateTab: (tab: PatientPortalTabId) => void;
}

function formatClinicalTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function HomeOverviewTab({
  firstName,
  selectedEpisodeId,
  onNavigateTab,
}: HomeOverviewTabProps) {
  const queryClient = useQueryClient();
  const carePlanQuery = useEpisodeCarePlanQuery(selectedEpisodeId);
  const overviewQuery = useEpisodeOverviewQuery(selectedEpisodeId);
  const tasksQuery = useEpisodeTasksQuery(selectedEpisodeId);
  const routinesQuery = usePersonalRoutinesQuery(true);

  const [questionOpen, setQuestionOpen] = useState(false);
  const [questionCategory, setQuestionCategory] =
    useState<QuestionCategory>('INSTRUCTION_CLARIFICATION');
  const [questionText, setQuestionText] = useState('');
  const [emergencyConfirmed, setEmergencyConfirmed] = useState(false);
  const [questionBanner, setQuestionBanner] = useState<string | null>(null);
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const ackMutation = useMutation({
    mutationFn: async (planVersionId: string) => {
      const { data, error } = await wellnestApi.POST('/v1/episodes/{id}/acknowledgements', {
        params: { path: { id: selectedEpisodeId! } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
        body: {
          planVersionId,
          status: 'UNDERSTOOD',
        },
      });
      if (error || !data) {
        throw new Error(
          (error as { message?: string })?.message ?? 'Could not record acknowledgement.',
        );
      }
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['episode-care-plan', selectedEpisodeId] });
    },
  });

  const submitQuestionMutation = useMutation({
    mutationFn: async () => {
      if (!emergencyConfirmed) {
        throw new Error('Please confirm that urgent symptoms require direct phone/emergency care.');
      }
      const { data, error } = await wellnestApi.POST('/v1/episodes/{id}/questions', {
        params: { path: { id: selectedEpisodeId! } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
        body: {
          category: questionCategory,
          message: questionText.trim(),
          emergencyNoticeAcknowledged: true,
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Failed to send question.');
      }
      return data;
    },
    onSuccess: () => {
      setQuestionText('');
      setEmergencyConfirmed(false);
      setQuestionError(null);
      setQuestionOpen(false);
      setQuestionBanner('Your question has been routed to the clinic SLA queue.');
      void queryClient.invalidateQueries({ queryKey: ['episode-tasks', selectedEpisodeId] });
    },
    onError: (err: Error) => setQuestionError(err.message),
  });

  const plan = carePlanQuery.data;
  const overview = overviewQuery.data;
  const current = plan?.currentVersion ?? null;
  const personalCount = routinesQuery.data?.items?.length ?? 0;
  const episodePendingTasks =
    tasksQuery.data?.tasks.filter((t) => t.status === 'PENDING').length ?? 0;
  const totalOpenTasks = personalCount + episodePendingTasks;
  const nextFollowUp = plan?.followUps[0] ?? null;

  function handleQuestionSubmit(e: FormEvent) {
    e.preventDefault();
    submitQuestionMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <p className="text-[12px] font-semibold tracking-wider text-[#0F766E]">
          YOUR RECOVERY, ONE STEP AT A TIME
        </p>
        <h1 className="font-heading text-[30px] font-bold leading-tight tracking-tight text-[#0F4C5C] sm:text-[34px]">
          Good morning, {firstName}.
        </h1>
        <p className="text-[16px] text-[#526570]">
          Your latest care plan and next steps, all in one place.
        </p>
      </div>

      {!selectedEpisodeId && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-[12px] border border-[#DCE5E9] bg-white p-7 lg:col-span-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF7F5] px-3 py-1 text-xs font-semibold text-[#0F766E]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Personal Routine Mode Active
            </span>
            <h2 className="font-heading text-[26px] font-bold text-[#0F4C5C]">
              Manage your daily care routines &amp; medicines anytime
            </h2>
            <p className="text-[15px] leading-relaxed text-[#526570]">
              You currently have <strong>{personalCount}</strong> personal reminder item(s) saved.
              If you were discharged from a partner hospital, link your clinic invite code to view
              your clinician-confirmed care plan here.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigateTab('TASKS')}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-[8px] bg-[#0F766E] px-5 py-2.5 text-[15px] font-semibold text-white hover:bg-[#0B5D56]"
              >
                Open Personal Checklist &amp; Routines
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <Link
                href="/invite"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-[8px] border border-[#71868F] bg-white px-5 py-2.5 text-[15px] font-semibold text-[#0F4C5C] hover:bg-[#F8FAFC]"
              >
                Accept Clinic Invite Code
              </Link>
            </div>
          </div>

          <div className="rounded-[12px] border border-[#DCE5E9] bg-[#EFF3F6] p-6 lg:col-span-4">
            <FileText className="h-6 w-6 text-[#0F4C5C]" aria-hidden="true" />
            <h3 className="font-heading mt-4 text-[18px] font-bold text-[#0F4C5C]">
              Your role. Their review.
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-[#526570]">
              Self-entered items stay clearly separated as personal reminders. Only clinician-signed
              discharge plans carry the &ldquo;Confirmed by Care Team&rdquo; badge.
            </p>
          </div>
        </div>
      )}

      {selectedEpisodeId && (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="space-y-5 rounded-[12px] border border-[#DCE5E9] bg-white p-6 sm:p-7 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-[12px] font-semibold tracking-wider text-[#0F766E]">
                ACTIVE EPISODE
              </span>
              <span className="text-[14px] text-[#526570]">
                Since {formatClinicalTimestamp(plan?.episode.startedAt)}
              </span>
            </div>

            {carePlanQuery.isLoading ? (
              <p className="text-sm text-[#526570]">Loading confirmed discharge plan...</p>
            ) : !current ? (
              <div className="space-y-3 rounded-[10px] border border-[#E8C78B] bg-[#FFF6E6] p-4">
                <p className="font-semibold text-[#885217]">
                  Care plan draft is being prepared by your hospital care team
                </p>
                <p className="text-sm text-[#526570]">
                  Pathway: <strong>{overview?.pathway ?? plan?.episode.pathway}</strong>. Only
                  clinician-confirmed snapshots appear once published.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <h2 className="font-heading text-[26px] font-bold leading-snug text-[#0F4C5C] sm:text-[28px]">
                    {current.reasonForVisitApproved}
                  </h2>
                  <p className="text-[15px] text-[#526570]">
                    Pathway: {plan?.episode.pathway} · Clinical guidance approved for your home
                    recovery.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[12px] font-semibold text-[#526570]">CARE PLAN</p>
                    <p className="text-[16px] font-semibold text-[#18343D]">
                      Version {current.versionNumber} · After your discharge
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#526570]">LAST UPDATED</p>
                    <p className="text-[16px] font-semibold text-[#18343D]">
                      {formatClinicalTimestamp(current.publishedAt)}
                    </p>
                  </div>
                </div>

                <ProvenanceBanner kind="CONFIRMED" />

                <div className="flex items-center gap-2 text-[14px] text-[#526570]">
                  <FileText className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span>
                    {current.authorName} · {formatClinicalTimestamp(current.publishedAt)}
                  </span>
                </div>

                <div className="space-y-2 rounded-[8px] bg-[#EDF7F5] p-4">
                  <p className="text-[14px] font-semibold text-[#0F766E]">
                    What Changed in v{current.versionNumber}
                  </p>
                  <p className="text-[15px] text-[#18343D]">{current.changeSummary}</p>
                  {current.previousVersionNumber && (
                    <p className="text-[12px] text-[#526570]">
                      Previous version: v{current.previousVersionNumber} ·{' '}
                      {formatClinicalTimestamp(current.previousPublishedAt)}
                    </p>
                  )}
                </div>

                {questionBanner && (
                  <div className="rounded-[8px] border border-[#0F766E]/30 bg-[#EDF7F5] p-3 text-xs font-semibold text-[#0F766E]">
                    {questionBanner}
                  </div>
                )}

                {pdfError && (
                  <div className="rounded-[8px] border border-[#FECDD3] bg-[#FFF1F2] p-3 text-xs font-medium text-[#BE123C]">
                    {pdfError}
                  </div>
                )}

                {plan?.currentAcknowledgement ? (
                  <ProvenanceBanner
                    kind="RECEIPT"
                    label={`You Acknowledged Receipt · v${current.versionNumber} on ${formatClinicalTimestamp(plan.currentAcknowledgement.acknowledgedAt)}`}
                  />
                ) : null}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {plan?.episode.accessMode === 'PATIENT' && !plan.currentAcknowledgement && (
                    <button
                      type="button"
                      disabled={ackMutation.isPending}
                      onClick={() => ackMutation.mutate(current.id)}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-[8px] bg-[#0F766E] px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#0B5D56] disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      <span>
                        {ackMutation.isPending ? 'Recording receipt...' : 'Acknowledge Understanding'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setQuestionOpen((prev) => !prev)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-[8px] border border-[#71868F] bg-white px-5 py-3 text-[15px] font-semibold text-[#0F4C5C] transition-colors hover:bg-[#F8FAFC]"
                  >
                    <MessageSquare className="h-5 w-5" aria-hidden="true" />
                    <span>I Have a Question</span>
                  </button>

                  {selectedEpisodeId ? (
                    <button
                      type="button"
                      disabled={pdfDownloading}
                      onClick={() => {
                        setPdfError(null);
                        setPdfDownloading(true);
                        void downloadAuthenticatedFile({
                          path: `/v1/episodes/${selectedEpisodeId}/care-plan/pdf`,
                          fallbackFileName: `wellnest-care-plan-v${current.versionNumber}.pdf`,
                        })
                          .catch((err: unknown) => {
                            setPdfError(
                              err instanceof Error
                                ? err.message
                                : 'Could not download care plan PDF.',
                            );
                          })
                          .finally(() => {
                            setPdfDownloading(false);
                          });
                      }}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[8px] border border-[#CBD5E1] bg-white px-4 py-3 text-[15px] font-semibold text-[#0F4C5C] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>{pdfDownloading ? 'Preparing PDF...' : 'Download PDF'}</span>
                    </button>
                  ) : null}
                </div>

                {questionOpen && (
                  <form
                    onSubmit={handleQuestionSubmit}
                    className="space-y-3 rounded-[10px] border border-[#DCE5E9] bg-[#F8FAFC] p-4"
                  >
                    <p className="text-sm font-semibold text-[#0F4C5C]">
                      Send a non-urgent question to {overview?.facilityName}
                    </p>
                    {questionError && (
                      <div role="alert" className="rounded bg-[#FFF5F6] p-2 text-xs text-[#9F2940]">
                        {questionError}
                      </div>
                    )}
                    <select
                      value={questionCategory}
                      onChange={(e) => setQuestionCategory(e.target.value as QuestionCategory)}
                      className="h-10 w-full rounded-lg border border-[#A2B3C0] bg-white px-3 text-sm"
                    >
                      {QUESTION_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c.replaceAll('_', ' ')}
                        </option>
                      ))}
                    </select>
                    <textarea
                      required
                      minLength={5}
                      rows={3}
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      placeholder="Describe what needs clarification in your discharge instructions..."
                      className="w-full rounded-lg border border-[#A2B3C0] bg-white p-3 text-sm"
                    />
                    <label className="flex items-start gap-2 rounded border border-[#E6ACB6] bg-[#FFF5F6] p-2.5 text-xs text-[#9F2940]">
                      <input
                        type="checkbox"
                        checked={emergencyConfirmed}
                        onChange={(e) => setEmergencyConfirmed(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#9F2940]"
                      />
                      <span>
                        I confirm this is not an emergency. For urgent chest pain, fever, or bleeding
                        I will call {overview?.emergencyPhone ?? '108'} directly.
                      </span>
                    </label>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setQuestionOpen(false)}
                        className="rounded-lg border border-[#DCE5E9] bg-white px-3 py-2 text-xs font-semibold text-[#526570]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submitQuestionMutation.isPending}
                        className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5D56]"
                      >
                        {submitQuestionMutation.isPending ? 'Sending...' : 'Submit Question'}
                      </button>
                    </div>
                  </form>
                )}

                <p className="text-[13px] text-[#526570]">
                  Acknowledging means you have read and understood this version. It does not send a
                  symptom update or replace medical advice.
                </p>
              </>
            )}
          </div>

          <aside className="space-y-5 lg:col-span-4">
            <div className="space-y-5 rounded-[12px] border border-[#DCE5E9] bg-white p-6">
              <h3 className="font-heading text-[20px] font-bold text-[#0F4C5C]">Your care team</h3>

              <div className="flex items-center gap-4">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-[#EDF7F5]">
                  <Image
                    src="/images/clinician-priya.png"
                    alt="Attending clinician portrait"
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </div>
                <div>
                  <p className="text-[17px] font-semibold text-[#18343D]">
                    {current?.authorName ?? overview?.leadClinicianName ?? 'Attending Clinician'}
                  </p>
                  <p className="text-[14px] text-[#526570]">
                    {overview?.careTeamName ?? 'Care Transition Team'}
                  </p>
                </div>
              </div>

              <p className="text-[16px] font-semibold text-[#18343D]">
                {overview?.facilityName ?? 'Treating Hospital Clinic'}
              </p>

              <div className="text-[14px] text-[#526570]">
                <p>{overview?.afterHoursRoute ?? 'Mon–Fri, 8:00 am–5:00 pm'}</p>
                <p>Routine replies within 2 business days.</p>
              </div>

              <a
                href={`tel:${overview?.emergencyPhone ?? '108'}`}
                className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-[8px] border border-[#71868F] bg-white px-4 py-2.5 text-[15px] font-semibold text-[#0F4C5C] hover:bg-[#F8FAFC]"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>Call clinic</span>
              </a>

              <p className="text-[13px] text-[#526570]">
                Emergency line: {overview?.emergencyPhone ?? '108'}
              </p>
            </div>

            <div className="space-y-3 rounded-[12px] border border-[#DCE5E9] bg-[#EFF3F6] p-5">
              <FileText className="h-[22px] w-[22px] text-[#0F4C5C]" aria-hidden="true" />
              <h3 className="font-heading text-[18px] font-bold text-[#0F4C5C]">
                Your role. Their review.
              </h3>
              <p className="text-[15px] leading-relaxed text-[#526570]">
                Your acknowledgement records receipt. Only a care team confirmation means clinical
                content was reviewed.
              </p>
            </div>
          </aside>
        </div>
      )}

      <div className="space-y-4">
        <h2 className="font-heading text-[22px] font-bold text-[#0F4C5C]">
          A little clarity for today
        </h2>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col justify-between gap-4 rounded-[12px] border border-[#DCE5E9] bg-white p-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-[#18343D]">
                <Circle className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
                <h3 className="text-[18px] font-semibold">Your recovery checklist</h3>
              </div>
              <p className="text-[15px] text-[#526570]">
                {totalOpenTasks} active reminder / checklist item(s) to keep you on track. Your checks
                are not clinical confirmations.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigateTab('TASKS')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-[#71868F] bg-white px-4 py-2 text-[15px] font-semibold text-[#0F4C5C] hover:bg-[#F8FAFC]"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                <span>View my tasks</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-[12px] border border-[#DCE5E9] bg-white p-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-[#18343D]">
                <Calendar className="h-5 w-5 text-[#0F4C5C]" aria-hidden="true" />
                <h3 className="text-[18px] font-semibold">Your next follow-up</h3>
              </div>
              {nextFollowUp ? (
                <div className="text-[15px] text-[#526570]">
                  <p>
                    {formatClinicalTimestamp(nextFollowUp.appointmentAt)} · {nextFollowUp.locationText}
                  </p>
                  <p className="font-medium text-[#18343D]">{nextFollowUp.providerRef}</p>
                </div>
              ) : (
                <p className="text-[15px] text-[#526570]">
                  Check your follow-up schedule or add a personal doctor visit reminder in Tasks.
                </p>
              )}
            </div>
            {nextFollowUp ? (
              <ProvenanceBanner kind="CONFIRMED" />
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('TASKS')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-[#71868F] bg-white px-4 py-2 text-[15px] font-semibold text-[#0F4C5C] hover:bg-[#F8FAFC]"
                >
                  Open follow-ups &rarr;
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
