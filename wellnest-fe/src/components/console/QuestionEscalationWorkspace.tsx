'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, X } from 'lucide-react';
import { wellnestApi } from '@/lib/api-client';
import {
  formatSlaCountdown,
  formatUtcTimeOnly,
  type ConsoleDirectory,
  type ConsoleQuestionItem,
} from './console-types';

interface QuestionEscalationWorkspaceProps {
  readonly questions: readonly ConsoleQuestionItem[];
  readonly directory: ConsoleDirectory | null;
  readonly currentStaffId: string;
}

export function QuestionEscalationWorkspace({
  questions,
  directory,
  currentStaffId,
}: QuestionEscalationWorkspaceProps) {
  const queryClient = useQueryClient();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [filterMode, setFilterMode] = useState<'ALL' | 'MINE'>('ALL');
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [showAllQueue, setShowAllQueue] = useState(false);

  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<string>('');
  const [internalNoteOpen, setInternalNoteOpen] = useState(false);
  const [internalNoteText, setInternalNoteText] = useState('');
  const [patientReplyText, setPatientReplyText] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const openList = questions.filter((q) => q.status !== 'RESPONDED' && q.status !== 'CLOSED');
  const myList = openList.filter((q) => q.assignedStaffId === currentStaffId);
  const urgentCount = openList.filter(
    (q) => new Date(q.responseDueAt).getTime() - nowMs <= 30 * 60 * 1000,
  ).length;
  const unassignedCount = openList.filter((q) => !q.assignedStaffId).length;

  const displayedList = (filterMode === 'MINE' ? myList : openList)
    .slice()
    .sort((a, b) => {
      const diff = new Date(a.responseDueAt).getTime() - new Date(b.responseDueAt).getTime();
      return sortAsc ? diff : -diff;
    });

  const activeQuestion =
    questions.find((q) => q.id === selectedQuestionId) ?? displayedList[0] ?? questions[0] ?? null;

  useEffect(() => {
    if (!activeQuestion) return;
    setSelectedTeamId(activeQuestion.assignedTeamId ?? directory?.careTeams[0]?.id ?? '');
    setSelectedAssigneeId(activeQuestion.assignedStaffId ?? directory?.staffMembers[0]?.id ?? '');
  }, [activeQuestion?.id, directory]);

  const routeMutation = useMutation({
    mutationFn: async (params: { questionId: string; escalate: boolean }) => {
      const { data, error } = await wellnestApi.POST('/v1/clinician/questions/{id}/route', {
        params: { path: { id: params.questionId } },
        body: {
          ...(selectedTeamId ? { assignedTeamId: selectedTeamId } : {}),
          ...(selectedAssigneeId ? { assignedStaffId: selectedAssigneeId } : {}),
          priority: params.escalate ? 'HIGH' : undefined,
          escalate: params.escalate,
        },
      });
      if (error || !data) throw new Error('Could not route question.');
      return data;
    },
    onSuccess: (res) => {
      setToastMsg(`Question status updated to ${res.status} with named clinician ownership.`);
      void queryClient.invalidateQueries({ queryKey: ['clinician-questions'] });
      void queryClient.invalidateQueries({ queryKey: ['clinician-episodes'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: async (questionId: string) => {
      const { data, error } = await wellnestApi.POST('/v1/clinician/questions/{id}/notes', {
        params: { path: { id: questionId } },
        body: { note: internalNoteText.trim() },
      });
      if (error || !data) throw new Error('Could not record internal note.');
      return data;
    },
    onSuccess: () => {
      setInternalNoteText('');
      setInternalNoteOpen(false);
      setToastMsg('Internal provenance note added.');
      void queryClient.invalidateQueries({ queryKey: ['clinician-questions'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
  });

  const respondMutation = useMutation({
    mutationFn: async (questionId: string) => {
      const { data, error } = await wellnestApi.POST('/v1/clinician/questions/{id}/respond', {
        params: { path: { id: questionId } },
        body: { responseText: patientReplyText.trim(), closeQuestion: true },
      });
      if (error || !data) throw new Error('Could not send reply.');
      return data;
    },
    onSuccess: () => {
      setPatientReplyText('');
      setToastMsg('Verified clinician clarification sent safely to patient.');
      void queryClient.invalidateQueries({ queryKey: ['clinician-questions'] });
      void queryClient.invalidateQueries({ queryKey: ['clinician-episodes'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-governance'] });
    },
  });

  const visibleQueueItems = showAllQueue ? displayedList : displayedList.slice(0, 6);
  const selectedStaffObj = directory?.staffMembers.find((s) => s.id === selectedAssigneeId);

  function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!activeQuestion) return;
    addNoteMutation.mutate(activeQuestion.id);
  }

  function handleReplySubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeQuestion) return;
    respondMutation.mutate(activeQuestion.id);
  }

  return (
    <div className="space-y-6">
      {/* Heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold tracking-[0.06em] text-[#64748b]">
            {`WORKSPACE  /  TRANSITIONS OF CARE`}
          </p>
          <h1 className="font-heading text-[28px] font-semibold leading-tight text-[#0f172a]">
            Question escalation
          </h1>
          <p className="text-[14px] text-[#64748b]">
            A named owner. A clear deadline. No question left behind.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFilterMode((m) => (m === 'ALL' ? 'MINE' : 'ALL'))}
          className="rounded-[7px] border border-[#e2e8f0] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
        >
          Team routing ({directory?.careTeams.length ?? 0})
        </button>
      </div>

      {toastMsg && (
        <div className="flex items-center justify-between rounded-[8px] border border-[#99d4cb] bg-[#f0fdfa] px-4 py-3 text-xs font-medium text-[#0f766e]">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {toastMsg}
          </span>
          <button type="button" onClick={() => setToastMsg(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Escalation summary KPI cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex items-center gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
          <span className="font-heading text-[28px] font-semibold text-[#0f172a]">
            {String(openList.length).padStart(2, '0')}
          </span>
          <div>
            <p className="text-[13px] font-semibold text-[#0f172a]">Open questions</p>
            <p className="text-[11px] text-[#64748b]">
              Across {directory?.careTeams.length ?? 1} care teams
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
          <span className="font-heading text-[28px] font-semibold text-[#b45309]">
            {String(urgentCount).padStart(2, '0')}
          </span>
          <div>
            <p className="text-[13px] font-semibold text-[#0f172a]">Urgent SLA (&lt; 30m)</p>
            <p className="text-[11px] text-[#64748b]">Medication &amp; high-priority triage</p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-4">
          <span className="font-heading text-[28px] font-semibold text-[#0f172a]">
            {String(unassignedCount).padStart(2, '0')}
          </span>
          <div>
            <p className="text-[13px] font-semibold text-[#0f172a]">Awaiting assignment</p>
            <p className="text-[11px] text-[#64748b]">Route to a named owner</p>
          </div>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        {/* Left: Prioritized questions queue */}
        <section className="w-full shrink-0 overflow-hidden rounded-[8px] border border-[#e2e8f0] bg-white lg:w-[440px] xl:w-[515px]">
          <div className="flex items-center gap-3 border-b border-[#e2e8f0] p-4">
            <button
              type="button"
              onClick={() => setFilterMode('ALL')}
              className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium ${
                filterMode === 'ALL' ? 'bg-[#ccfbf1] text-[#0f766e]' : 'text-[#64748b]'
              }`}
            >
              {`All open  ${String(openList.length).padStart(2, '0')}`}
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('MINE')}
              className={`rounded-[5px] px-2.5 py-1 text-[12px] font-medium ${
                filterMode === 'MINE' ? 'bg-[#ccfbf1] text-[#0f766e]' : 'text-[#64748b]'
              }`}
            >
              {`My queue  ${String(myList.length).padStart(2, '0')}`}
            </button>
            <button
              type="button"
              onClick={() => setSortAsc((s) => !s)}
              className="ml-auto text-[12px] font-medium text-[#64748b] hover:text-[#0f172a]"
            >
              {sortAsc ? 'SLA ↑' : 'SLA ↓'}
            </button>
          </div>

          <div className="divide-y divide-[#e2e8f0]">
            {visibleQueueItems.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#64748b]">
                All questions in this queue have been resolved.
              </p>
            ) : (
              visibleQueueItems.map((q) => {
                const isSelected = activeQuestion?.id === q.id;
                const sla = formatSlaCountdown(q.responseDueAt, nowMs);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setSelectedQuestionId(q.id)}
                    className={`flex w-full flex-col gap-1.5 p-4 text-left transition-colors ${
                      isSelected ? 'bg-[#f0fdfa]' : 'bg-white hover:bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#0f172a]">
                        {q.externalPatientRef} · {q.encounterRef}
                      </span>
                      <span
                        className={`rounded-[5px] px-2.5 py-1 font-mono text-[11px] font-medium ${
                          sla.isUrgent
                            ? 'bg-[#fef3c7] text-[#92400e]'
                            : 'bg-[#f1f5f9] text-[#475569]'
                        }`}
                      >
                        {sla.label}
                      </span>
                    </div>

                    <p
                      className={`text-[13px] leading-snug text-[#0f172a] ${
                        isSelected ? 'font-semibold' : 'font-normal'
                      }`}
                    >
                      {q.messageText}
                    </p>

                    <p className="text-[9px] text-[#64748b]">
                      {`${q.submittedByRole === 'PATIENT' ? 'Patient' : 'Caregiver'}  ·  ${q.category.replaceAll('_', ' ')}`}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                      <span
                        className={`font-medium ${
                          q.assignedStaffName ? 'text-[#0f766e]' : 'text-[#b45309]'
                        }`}
                      >
                        {`↳  ${q.assignedStaffName ?? 'Unassigned'}`}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] font-semibold text-[#0f766e]">Selected →</span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {displayedList.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllQueue((v) => !v)}
              className="w-full border-t border-[#e2e8f0] bg-[#f8fafc] p-3 text-left text-[11px] font-medium text-[#0f766e]"
            >
              {showAllQueue
                ? 'Collapse extra questions ↑'
                : `View ${displayedList.length - 6} more questions ↓`}
            </button>
          )}
        </section>

        {/* Right: Question detail drawer */}
        {activeQuestion ? (
          <section className="flex flex-1 flex-col gap-4 rounded-[8px] border border-[#e2e8f0] bg-white p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-[18px] font-semibold text-[#0f172a]">
                Question details
              </h2>
              <span
                className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium ${
                  activeQuestion.priority === 'HIGH'
                    ? 'bg-[#fef3c7] text-[#92400e]'
                    : 'bg-[#f1f5f9] text-[#475569]'
                }`}
              >
                {activeQuestion.priority === 'HIGH' ? 'High priority' : 'Standard SLA'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] text-[#64748b]">
                {`Q-${activeQuestion.id.slice(0, 6).toUpperCase()}  ·  RECEIVED ${formatUtcTimeOnly(activeQuestion.createdAt)} UTC`}
              </p>
              <span className="rounded-[5px] bg-[#fef3c7] px-2.5 py-1 font-mono text-[11px] font-medium text-[#92400e]">
                {`◷  SLA ${formatSlaCountdown(activeQuestion.responseDueAt, nowMs).label}`}
              </span>
            </div>

            <div className="space-y-1 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3">
              <p className="text-[13px] font-semibold text-[#0f172a]">
                {`${activeQuestion.externalPatientRef} · ${activeQuestion.encounterRef}`}
              </p>
              <p className="text-[11px] font-medium text-[#0f766e]">
                {activeQuestion.submittedByRole === 'CAREGIVER'
                  ? '✓ Authorized caregiver proxy verified  ·  '
                  : 'Patient submitted · '}
                {activeQuestion.identityVerificationState === 'VERIFIED'
                  ? '✓ Patient identity confirmed'
                  : 'Identity confirmation pending'}
              </p>
            </div>

            <blockquote className="space-y-2 rounded-[8px] bg-[#f0fdfa] p-4">
              <p className="text-[10px] font-semibold text-[#0f766e]">
                PATIENT / CAREGIVER QUESTION
              </p>
              <p className="text-[16px] font-medium leading-snug text-[#0f172a]">
                &ldquo;{activeQuestion.messageText}&rdquo;
              </p>
            </blockquote>

            <div className="flex flex-wrap gap-2">
              <span className="rounded-[5px] bg-[#ccfbf1] px-2.5 py-1 text-[11px] font-medium text-[#0f766e]">
                {activeQuestion.queueId}
              </span>
              <span className="rounded-[5px] bg-[#fee2e2] px-2.5 py-1 text-[11px] font-medium text-[#b91c1c]">
                {activeQuestion.category.replaceAll('_', ' ')} · {activeQuestion.status}
              </span>
            </div>

            <p className="text-[11px] font-medium text-[#b45309]">
              Clinical decision required. No automated medication advice is sent.
            </p>

            {/* Named clinical routing */}
            <div className="space-y-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
              <p className="text-[13px] font-semibold text-[#0f172a]">
                Route to a named team member
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 rounded-[8px] border border-[#e2e8f0] bg-white p-2.5">
                  <span className="block text-[9px] font-semibold text-[#64748b]">CARE TEAM</span>
                  <select
                    value={selectedTeamId}
                    onChange={(e) => setSelectedTeamId(e.target.value)}
                    className="w-full bg-transparent text-[12px] font-medium text-[#0f172a] focus:outline-none"
                  >
                    {(directory?.careTeams ?? []).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 rounded-[8px] border border-[#e2e8f0] bg-white p-2.5">
                  <span className="block text-[9px] font-semibold text-[#64748b]">
                    RESPONSIBLE CLINICIAN
                  </span>
                  <select
                    value={selectedAssigneeId}
                    onChange={(e) => setSelectedAssigneeId(e.target.value)}
                    className="w-full bg-transparent text-[12px] font-medium text-[#0f172a] focus:outline-none"
                  >
                    {(directory?.staffMembers ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.displayName} ({s.role})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="text-[10px] leading-snug text-[#64748b]">
                Current owner: {activeQuestion.assignedStaffName ?? 'Unassigned'} ·{' '}
                {activeQuestion.assignedTeamName ?? 'Triage queue'}
              </p>
            </div>

            {/* Activity & provenance */}
            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold text-[#0f172a]">Activity &amp; provenance</p>
              <div className="space-y-1 font-mono text-[10px] text-[#64748b]">
                <p>
                  {formatUtcTimeOnly(activeQuestion.createdAt)} Question received ·{' '}
                  {activeQuestion.submittedByRole.toLowerCase()}
                </p>
                {activeQuestion.internalNotes.map((entry, idx) => (
                  <p key={`${entry.createdAt}-${idx}`}>
                    {formatUtcTimeOnly(entry.createdAt)} {entry.note} ({entry.actorName})
                  </p>
                ))}
                {activeQuestion.respondedAt && activeQuestion.responseText && (
                  <p className="text-[#0f766e]">
                    {formatUtcTimeOnly(activeQuestion.respondedAt)} Replied by{' '}
                    {activeQuestion.respondedByName ?? 'Clinician'}: &ldquo;
                    {activeQuestion.responseText}&rdquo;
                  </p>
                )}
              </div>
            </div>

            {/* Optional internal note form */}
            {internalNoteOpen && (
              <form onSubmit={handleAddNote} className="flex gap-2">
                <input
                  required
                  value={internalNoteText}
                  onChange={(e) => setInternalNoteText(e.target.value)}
                  placeholder="Internal clinical handoff note (not sent to patient)..."
                  className="h-9 flex-1 rounded-[6px] border border-[#cbd5e1] px-3 text-xs"
                />
                <button
                  type="submit"
                  disabled={addNoteMutation.isPending}
                  className="h-9 rounded-[6px] bg-[#0f172a] px-3 text-xs font-semibold text-white"
                >
                  Save note
                </button>
              </form>
            )}

            {/* Direct verified patient response */}
            {activeQuestion.status !== 'RESPONDED' && (
              <form
                onSubmit={handleReplySubmit}
                className="flex flex-col gap-2 border-t border-[#f1f5f9] pt-3 sm:flex-row"
              >
                <input
                  value={patientReplyText}
                  onChange={(e) => setPatientReplyText(e.target.value)}
                  placeholder="Write verified clinician answer to patient / caregiver..."
                  className="h-10 flex-1 rounded-[8px] border border-[#cbd5e1] px-3 text-xs"
                />
                <button
                  type="submit"
                  disabled={patientReplyText.trim().length < 3 || respondMutation.isPending}
                  className="h-10 rounded-[8px] bg-[#0f172a] px-3.5 text-xs font-semibold text-white disabled:opacity-40"
                >
                  Send verified reply
                </button>
              </form>
            )}

            {/* Escalation actions */}
            <div className="flex flex-wrap justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setInternalNoteOpen((o) => !o)}
                className="rounded-[8px] border border-[#e2e8f0] bg-white px-3 py-2.5 text-[12px] font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
              >
                {internalNoteOpen ? 'Cancel note' : 'Add internal note'}
              </button>
              <button
                type="button"
                disabled={routeMutation.isPending}
                onClick={() =>
                  routeMutation.mutate({ questionId: activeQuestion.id, escalate: true })
                }
                className="rounded-[8px] border border-[#0f766e] bg-[#0f766e] px-3.5 py-2.5 text-[12px] font-semibold text-white hover:bg-[#0d625b] disabled:opacity-50"
              >
                {`Escalate to ${selectedStaffObj?.displayName.split('(')[0]?.trim() ?? 'Clinician'}  →`}
              </button>
            </div>
          </section>
        ) : (
          <div className="flex-1 rounded-[8px] border border-[#e2e8f0] bg-white p-8 text-center text-sm text-[#64748b]">
            No questions recorded yet in this facility.
          </div>
        )}
      </div>
    </div>
  );
}
