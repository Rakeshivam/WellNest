'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Clock, Lock, Plus, Trash2 } from 'lucide-react';
import type { MealTiming, RoutineKind } from '@wellnest/validation';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { VerificationStatusBadge } from '@/components/ui/VerificationStatusBadge';
import { wellnestApi } from '@/lib/api-client';

const MEAL_OPTIONS: { value: MealTiming; label: string }[] = [
  { value: 'BEFORE_FOOD', label: 'Before food' },
  { value: 'AFTER_FOOD', label: 'After food' },
  { value: 'BEDTIME', label: 'Bedtime' },
  { value: 'ANYTIME', label: 'Anytime' },
];

const PRESET_TIMES = ['08:00', '13:00', '18:00', '21:00'] as const;

export function PersonalRoutineWorkspace() {
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<RoutineKind>('MEDICINE');
  const [title, setTitle] = useState('');
  const [doseOrDetail, setDoseOrDetail] = useState('');
  const [mealTiming, setMealTiming] = useState<MealTiming>('AFTER_FOOD');
  const [reminderTimes, setReminderTimes] = useState<string[]>(['08:00', '21:00']);
  const [customTime, setCustomTime] = useState('09:30');
  const [hideDetailsOnLockScreen, setHideDetailsOnLockScreen] = useState(true);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const routinesQuery = useQuery({
    queryKey: ['personal-routines'],
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/personal/routines');
      if (error || !data) throw new Error('Could not load personal routines.');
      return data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await wellnestApi.POST('/v1/personal/routines', {
        body: {
          kind,
          title,
          doseOrDetail: doseOrDetail.trim() || undefined,
          mealTiming,
          reminderTimes,
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
          hideDetailsOnLockScreen,
          disclaimerAccepted: true,
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Failed to save routine.');
      }
      return data;
    },
    onSuccess: () => {
      setTitle('');
      setDoseOrDetail('');
      setDisclaimerAccepted(false);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ['personal-routines'] });
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const logMutation = useMutation({
    mutationFn: async (params: { id: string; status: 'TAKEN' | 'COMPLETED' | 'SNOOZED' }) => {
      const { data, error } = await wellnestApi.POST('/v1/personal/routines/{id}/logs', {
        params: { path: { id: params.id } },
        body: {
          status: params.status,
          scheduledForIso: new Date().toISOString(),
          ...(params.status === 'SNOOZED' ? { snoozeMinutes: 15 } : {}),
        },
      });
      if (error || !data) throw new Error('Could not log reminder action.');
      return data;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['personal-routines'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await wellnestApi.DELETE('/v1/personal/routines/{id}', {
        params: { path: { id } },
      });
      if (error) throw new Error('Could not remove item.');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['personal-routines'] }),
  });

  function togglePresetTime(time: string) {
    setReminderTimes((prev) =>
      prev.includes(time) ? (prev.length > 1 ? prev.filter((t) => t !== time) : prev) : [...prev, time].sort(),
    );
  }

  function addCustomTime() {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(customTime) && !reminderTimes.includes(customTime)) {
      setReminderTimes((prev) => [...prev, customTime].sort());
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!disclaimerAccepted) {
      setFormError('Please confirm the personal tracker disclaimer before saving.');
      return;
    }
    setFormError(null);
    createMutation.mutate();
  }

  const items = routinesQuery.data?.items ?? [];
  const logs = routinesQuery.data?.recentLogs ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="space-y-4 lg:col-span-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#0F4C5C]" />
            Add Routine / Medicine
          </CardTitle>
          <VerificationStatusBadge state="SELF_ENTERED" />
        </div>

        <p className="rounded-lg bg-indigo-50 p-3 text-xs text-indigo-950">
          Self-entered tracker: reminders reflect your own entries. Always follow your treating
          doctor&apos;s written prescription.
        </p>

        {formError && (
          <div role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-900">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(['MEDICINE', 'CARE_TASK', 'APPOINTMENT'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                  kind === k
                    ? 'border-[#0F4C5C] bg-teal-50 text-[#0F4C5C]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                {k === 'MEDICINE' ? 'Medicine' : k === 'CARE_TASK' ? 'Care Task' : 'Follow-up'}
              </button>
            ))}
          </div>

          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Name</span>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={kind === 'MEDICINE' ? 'e.g. Metformin 500mg' : 'e.g. Dressing check'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Dose or Instructions (optional)</span>
            <input
              value={doseOrDetail}
              onChange={(e) => setDoseOrDetail(e.target.value)}
              placeholder="e.g. 1 tablet with water"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <div className="space-y-1">
            <span className="text-sm font-medium text-slate-700">Meal Timing</span>
            <div className="flex flex-wrap gap-1.5">
              {MEAL_OPTIONS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMealTiming(m.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    mealTiming === m.value
                      ? 'border-[#0F4C5C] bg-[#0F4C5C] text-white'
                      : 'border-slate-300 text-slate-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Reminder Times</span>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_TIMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => togglePresetTime(t)}
                  className={`rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${
                    reminderTimes.includes(t)
                      ? 'border-[#0F766E] bg-teal-50 text-[#0F766E]'
                      : 'border-slate-300 text-slate-500'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="time"
                value={customTime}
                onChange={(e) => setCustomTime(e.target.value)}
                className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
              />
              <Button variant="outline" onClick={addCustomTime} className="min-h-[34px] px-3 py-1 text-xs">
                Add Slot
              </Button>
            </div>
            <p className="text-xs text-slate-500">
              Active slots: <span className="font-mono">{reminderTimes.join(', ')}</span>
            </p>
          </div>

          <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={hideDetailsOnLockScreen}
              onChange={(e) => setHideDetailsOnLockScreen(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <strong>Hide medicine name on lock screen:</strong> Notifications say &ldquo;Wellnest
              routine reminder&rdquo; instead of drug details.
            </span>
          </label>

          <label className="flex items-start gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={disclaimerAccepted}
              onChange={(e) => setDisclaimerAccepted(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I understand Wellnest does not prescribe or verify self-entered doses.
            </span>
          </label>

          <Button type="submit" disabled={createMutation.isPending} className="w-full">
            {createMutation.isPending ? 'Saving...' : 'Save & Schedule Reminders'}
          </Button>
        </form>
      </Card>

      <div className="space-y-4 lg:col-span-3">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0F766E]" />
              My Saved Routine &amp; Medicine Reminders ({items.length})
            </CardTitle>
          </div>

          {routinesQuery.isLoading ? (
            <p className="text-sm text-slate-500">Loading your personal routines...</p>
          ) : items.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
              No personal medicines or tasks saved yet. Add your first item on the left to start
              getting scheduled reminders.
            </p>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const latestLog = logs.find((l) => l.itemId === item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                          {item.kind}
                        </span>
                        <VerificationStatusBadge state="SELF_ENTERED" />
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                      {item.doseOrDetail && (
                        <p className="text-sm text-slate-600">{item.doseOrDetail}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Clock className="h-3.5 w-3.5" />
                          {item.reminderTimes.join(' • ')}
                        </span>
                        <span>{item.mealTiming.replace('_', ' ')}</span>
                        {item.hideDetailsOnLockScreen && (
                          <span className="inline-flex items-center gap-1 text-[#0F4C5C]">
                            <Lock className="h-3 w-3" /> Lock-screen private
                          </span>
                        )}
                      </div>
                      {latestLog && (
                        <p className="text-xs font-medium text-teal-700">
                          Last logged: {latestLog.status} at{' '}
                          {new Date(latestLog.actedAt).toLocaleTimeString()}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        variant="primary"
                        onClick={() =>
                          logMutation.mutate({
                            id: item.id,
                            status: item.kind === 'MEDICINE' ? 'TAKEN' : 'COMPLETED',
                          })
                        }
                        className="min-h-[38px] gap-1 px-3 py-1.5 text-xs"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {item.kind === 'MEDICINE' ? 'Mark Taken' : 'Complete'}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => logMutation.mutate({ id: item.id, status: 'SNOOZED' })}
                        className="min-h-[38px] px-3 py-1.5 text-xs"
                      >
                        Snooze 15m
                      </Button>
                      <Button
                        variant="secondary"
                        aria-label={`Delete ${item.title}`}
                        onClick={() => deleteMutation.mutate(item.id)}
                        className="min-h-[38px] px-2.5 py-1.5 text-xs text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
