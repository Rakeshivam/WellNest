'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Calendar,
  Check,
  Clock,
  FileText,
  Lock,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import type { MealTiming, RoutineKind } from '@wellnest/validation';
import { ProvenanceBanner } from '@/components/patient/ProvenanceBanner';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { wellnestApi } from '@/lib/api-client';
import {
  ForbiddenScopeError,
  makeIdempotencyKey,
  useEpisodeCarePlanQuery,
  useEpisodeOverviewQuery,
  useEpisodeTasksQuery,
  usePersonalRoutinesQuery,
} from '@/lib/patient-portal-queries';

const MEAL_OPTIONS: { value: MealTiming; label: string }[] = [
  { value: 'BEFORE_FOOD', label: 'Before food' },
  { value: 'AFTER_FOOD', label: 'After food' },
  { value: 'BEDTIME', label: 'Bedtime' },
  { value: 'ANYTIME', label: 'Anytime' },
];

function downloadFollowUpIcs(params: {
  title: string;
  location: string;
  startIso: string | null;
  description: string;
}) {
  const start = params.startIso ? new Date(params.startIso) : new Date(Date.now() + 7 * 86400000);
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Wellnest//Clinical FollowUp//EN',
    'BEGIN:VEVENT',
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${params.title}`,
    `LOCATION:${params.location}`,
    `DESCRIPTION:${params.description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'wellnest-follow-up.ics';
  a.click();
  URL.revokeObjectURL(url);
}

export function TasksFollowUpsTab({ selectedEpisodeId }: { selectedEpisodeId: string | null }) {
  const queryClient = useQueryClient();
  const carePlanQuery = useEpisodeCarePlanQuery(selectedEpisodeId);
  const overviewQuery = useEpisodeOverviewQuery(selectedEpisodeId);
  const tasksQuery = useEpisodeTasksQuery(selectedEpisodeId);
  const routinesQuery = usePersonalRoutinesQuery(true);

  const [addOpen, setAddOpen] = useState(false);
  const [kind, setKind] = useState<RoutineKind>('MEDICINE');
  const [title, setTitle] = useState('');
  const [doseOrDetail, setDoseOrDetail] = useState('');
  const [mealTiming, setMealTiming] = useState<MealTiming>('AFTER_FOOD');
  const [reminderTime, setReminderTime] = useState('08:00');
  const [hideDetailsOnLockScreen, setHideDetailsOnLockScreen] = useState(true);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [appointmentReminderOn, setAppointmentReminderOn] = useState(true);

  const completeEpisodeTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await wellnestApi.POST('/v1/tasks/{id}/patient-completion', {
        params: { path: { id: taskId } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
      });
      if (error) throw new Error('Could not mark task complete.');
    },
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['episode-tasks', selectedEpisodeId] }),
  });

  const createPersonalMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await wellnestApi.POST('/v1/personal/routines', {
        body: {
          kind,
          title: title.trim(),
          doseOrDetail: doseOrDetail.trim() || undefined,
          mealTiming,
          reminderTimes: [reminderTime],
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
          hideDetailsOnLockScreen,
          disclaimerAccepted: true,
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Could not save routine.');
      }
      return data;
    },
    onSuccess: () => {
      setTitle('');
      setDoseOrDetail('');
      setDisclaimerAccepted(false);
      setFormError(null);
      setAddOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['personal-routines'] });
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const logPersonalMutation = useMutation({
    mutationFn: async (params: { id: string; status: 'TAKEN' | 'COMPLETED' | 'SNOOZED' }) => {
      const { error } = await wellnestApi.POST('/v1/personal/routines/{id}/logs', {
        params: { path: { id: params.id } },
        body: {
          status: params.status,
          scheduledForIso: new Date().toISOString(),
          ...(params.status === 'SNOOZED' ? { snoozeMinutes: 15 } : {}),
        },
      });
      if (error) throw new Error('Could not log personal reminder.');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['personal-routines'] }),
  });

  const deletePersonalMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await wellnestApi.DELETE('/v1/personal/routines/{id}', {
        params: { path: { id } },
      });
      if (error) throw new Error('Failed to remove routine.');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['personal-routines'] }),
  });

  function handleCreatePersonal(e: FormEvent) {
    e.preventDefault();
    if (!disclaimerAccepted) {
      setFormError('Please confirm the personal tracker disclaimer before saving.');
      return;
    }
    createPersonalMutation.mutate();
  }

  const episodeTasks = tasksQuery.data?.tasks ?? [];
  const episodeQuestions = tasksQuery.data?.questions ?? [];
  const personalItems = routinesQuery.data?.items ?? [];
  const followUp = carePlanQuery.data?.followUps[0] ?? null;
  const overview = overviewQuery.data;
  const isTasksExcluded = tasksQuery.error instanceof ForbiddenScopeError;

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <p className="text-[12px] font-semibold tracking-wider text-[#0F766E]">
          SMALL STEPS, CLEAR NEXT DATES
        </p>
        <h1 className="font-heading text-[32px] font-bold text-[#0F4C5C]">Tasks &amp; follow-ups</h1>
        <p className="text-[16px] text-[#526570]">
          Your own recovery checks are separate from clinic-confirmed appointments.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-6">
          {/* Personal & Discharge Recovery Checklist */}
          <section className="space-y-4 rounded-[12px] border border-[#DCE5E9] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-[22px] font-bold text-[#0F4C5C]">
                  Personal recovery checklist
                </h2>
                <p className="text-xs text-[#526570]">
                  Save personal routines or mark daily tasks done.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen((prev) => !prev)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] bg-[#0F4C5C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B3A47]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{addOpen ? 'Close form' : 'Add personal routine'}</span>
              </button>
            </div>

            {addOpen && (
              <form
                onSubmit={handleCreatePersonal}
                className="space-y-3 rounded-[10px] border border-[#DCE5E9] bg-[#F8FAFC] p-4"
              >
                {formError && (
                  <div role="alert" className="rounded bg-[#FFF5F6] p-2 text-xs text-[#9F2940]">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1.5">
                  {(['MEDICINE', 'CARE_TASK', 'APPOINTMENT'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setKind(k)}
                      className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                        kind === k
                          ? 'border-[#0F4C5C] bg-[#0F4C5C] text-white'
                          : 'border-[#DCE5E9] bg-white text-[#526570]'
                      }`}
                    >
                      {k === 'MEDICINE' ? 'Medicine' : k === 'CARE_TASK' ? 'Care task' : 'Visit'}
                    </button>
                  ))}
                </div>

                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Evening walk or Metformin 500mg"
                  className="h-10 w-full rounded-lg border border-[#A2B3C0] bg-white px-3 text-sm"
                />

                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    value={doseOrDetail}
                    onChange={(e) => setDoseOrDetail(e.target.value)}
                    placeholder="Dose / note"
                    className="h-10 rounded-lg border border-[#A2B3C0] bg-white px-3 text-sm"
                  />
                  <select
                    value={mealTiming}
                    onChange={(e) => setMealTiming(e.target.value as MealTiming)}
                    className="h-10 rounded-lg border border-[#A2B3C0] bg-white px-2 text-sm"
                  >
                    {MEAL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="h-10 rounded-lg border border-[#A2B3C0] bg-white px-2 font-mono text-sm"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-[#526570]">
                  <input
                    type="checkbox"
                    checked={hideDetailsOnLockScreen}
                    onChange={(e) => setHideDetailsOnLockScreen(e.target.checked)}
                    className="h-4 w-4 accent-[#0F766E]"
                  />
                  <Lock className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                  <span>Hide medicine details on lock-screen alerts</span>
                </label>

                <label className="flex items-start gap-2 rounded bg-[#EFF3F6] p-2.5 text-xs text-[#526570]">
                  <input
                    type="checkbox"
                    checked={disclaimerAccepted}
                    onChange={(e) => setDisclaimerAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#0F766E]"
                  />
                  <span>
                    I understand this is my personal tracker and not a clinician-confirmed
                    prescription.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={createPersonalMutation.isPending}
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0B5D56]"
                >
                  {createPersonalMutation.isPending ? 'Saving...' : 'Save Personal Routine'}
                </button>
              </form>
            )}

            {/* Episode Discharge Tasks */}
            {selectedEpisodeId && !isTasksExcluded && episodeTasks.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold tracking-wider text-[#0F766E]">
                  CLINICAL TRANSITION CHECKLIST
                </p>
                {episodeTasks.map((t) => {
                  const done = t.status === 'PATIENT_COMPLETED' || t.status === 'STAFF_VERIFIED';
                  return (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#DCE5E9] p-3.5"
                    >
                      <div>
                        <p className={`text-sm font-semibold ${done ? 'line-through text-[#526570]' : 'text-[#0F4C5C]'}`}>
                          {t.title}
                        </p>
                        {t.description && (
                          <p className="text-xs text-[#526570]">{t.description}</p>
                        )}
                      </div>
                      {!done && t.ownerType !== 'STAFF' ? (
                        <button
                          type="button"
                          onClick={() => completeEpisodeTaskMutation.mutate(t.id)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#0F766E] px-3 text-xs font-semibold text-white"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Mark done
                        </button>
                      ) : (
                        <span className="rounded-full bg-[#EDF7F5] px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
                          {t.status.replaceAll('_', ' ')}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Self-Entered Personal Routines */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold tracking-wider text-[#3730A3]">
                SELF-ENTERED ROUTINES &amp; REMINDERS
              </p>
              {personalItems.length === 0 ? (
                <p className="rounded-lg bg-[#F8FAFC] p-4 text-xs text-[#526570]">
                  No personal routine items yet. Click &ldquo;Add personal routine&rdquo; above to
                  save your daily care or medication reminders.
                </p>
              ) : (
                personalItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#DCE5E9] p-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F4C5C]">{item.title}</p>
                      <p className="text-xs text-[#526570]">
                        {item.kind} · {item.reminderTimes.join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          logPersonalMutation.mutate({
                            id: item.id,
                            status: item.kind === 'MEDICINE' ? 'TAKEN' : 'COMPLETED',
                          })
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 text-xs font-semibold text-white"
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Done
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          logPersonalMutation.mutate({ id: item.id, status: 'SNOOZED' })
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DCE5E9] px-2 text-xs text-[#526570]"
                      >
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        15m
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePersonalMutation.mutate(item.id)}
                        aria-label={`Remove ${item.title}`}
                        className="inline-flex min-h-[34px] items-center rounded-lg border border-[#E6ACB6] px-2 text-xs text-[#9F2940]"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {selectedEpisodeId && episodeQuestions.length > 0 && (
            <section className="space-y-3 rounded-[12px] border border-[#DCE5E9] bg-white p-6">
              <h3 className="font-heading text-[18px] font-bold text-[#0F4C5C]">
                Your Questions &amp; Care Team Replies
              </h3>
              {episodeQuestions.map((q) => (
                <div key={q.id} className="space-y-1.5 rounded-lg bg-[#F8FAFC] p-3.5 text-xs">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-[#0F4C5C]">{q.category.replaceAll('_', ' ')}</span>
                    <span className="rounded bg-[#EDF7F5] px-2 py-0.5 text-[#0F766E]">
                      {q.status}
                    </span>
                  </div>
                  <p className="text-[#18343D]">{q.messageText}</p>
                  {q.responseText && (
                    <div className="mt-2 rounded border-l-2 border-[#0F766E] bg-[#EDF7F5] p-2 text-[#0F4C5C]">
                      <strong>Care Team Reply:</strong> {q.responseText}
                    </div>
                  )}
                </div>
              ))}
            </section>
          )}
        </div>

        <aside className="space-y-5 lg:col-span-6">
          <div className="space-y-5 rounded-[12px] border border-[#DCE5E9] bg-white p-6 sm:p-7">
            <div className="flex items-center gap-3 text-[#0F4C5C]">
              <Calendar className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h2 className="font-heading text-[24px] font-bold">
                {followUp?.providerRef ?? 'Clinic Follow-Up Visit'}
              </h2>
            </div>

            {followUp ? (
              <>
                <ProvenanceBanner kind="CONFIRMED" />

                <div className="rounded-[10px] bg-[#EFF3F6] p-5">
                  <p className="font-heading text-[22px] font-bold text-[#0F4C5C]">
                    {followUp.appointmentAt
                      ? new Date(followUp.appointmentAt).toLocaleDateString('en-GB', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                        })
                      : 'Confirmed Follow-Up Window'}
                  </p>
                  <p className="mt-1 text-[15px] text-[#526570]">
                    {followUp.appointmentAt
                      ? new Date(followUp.appointmentAt).toLocaleTimeString('en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : followUp.bookingStatus}
                  </p>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-[#EDF7F5]">
                    <Image
                      src="/images/clinician-priya.png"
                      alt="Follow-up clinician portrait"
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-[17px] font-semibold text-[#18343D]">
                      {overview?.leadClinicianName ?? 'Attending Surgeon'}
                    </p>
                    <p className="text-[14px] text-[#526570]">In-person follow-up</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 text-[15px] text-[#18343D]">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#0F4C5C]" aria-hidden="true" />
                  <span>{followUp.locationText}</span>
                </div>

                <div className="flex items-start gap-2.5 text-[14px] text-[#526570]">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{followUp.sourceRef}</span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    downloadFollowUpIcs({
                      title: followUp.providerRef,
                      location: followUp.locationText,
                      startIso: followUp.appointmentAt ?? null,
                      description: followUp.contactInstructions,
                    })
                  }
                  className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-[8px] border border-[#71868F] bg-white px-4 py-3 text-[15px] font-semibold text-[#0F4C5C] hover:bg-[#F8FAFC]"
                >
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                  <span>Add to calendar</span>
                </button>

                <div className="h-px w-full bg-[#DCE5E9]" />

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="flex items-center gap-1.5 text-[15px] font-semibold text-[#18343D]">
                      <Bell className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                      <span>Remind me · {appointmentReminderOn ? 'On' : 'Off'}</span>
                    </p>
                    <p className="text-[13px] text-[#526570]">1 day before, privacy-safe alert</p>
                  </div>
                  <ToggleSwitch
                    checked={appointmentReminderOn}
                    onChange={setAppointmentReminderOn}
                    label="Appointment reminder"
                  />
                </div>
              </>
            ) : (
              <p className="text-sm text-[#526570]">
                No hospital-verified appointment linked yet. Once your clinic schedules a discharge
                follow-up, it appears here with calendar export.
              </p>
            )}
          </div>

          <div className="space-y-2 rounded-[12px] border border-[#DCE5E9] bg-[#EFF3F6] p-5">
            <h3 className="font-heading text-[18px] font-bold text-[#0F4C5C]">
              Need a different time?
            </h3>
            <p className="text-[15px] text-[#526570]">
              {followUp?.contactInstructions ??
                `Call ${overview?.emergencyPhone ?? 'your clinic'} to reschedule. Adding a calendar reminder stays local to your device.`}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
