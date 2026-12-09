import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { QuestionCategory } from '@wellnest/validation';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import {
  PageIntro,
  WellnestButton,
  WellnestCard,
  WellnestCheckboxRow,
  WellnestInput,
} from '@/components/ui/Controls';
import { UrgentHelpBanner } from '@/components/ui/UrgentHelpBanner';
import { VerificationBadge } from '@/components/ui/VerificationBadge';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { mobileApi } from '@/lib/api';
import { makeIdempotencyKey } from '@/lib/idempotency';
import {
  ForbiddenScopeError,
  useEpisodeCarePlanQuery,
  useEpisodeTasksQuery,
  useMyEpisodesQuery,
  usePersonalRoutinesQuery,
  useSharedEpisodesQuery,
} from '@/lib/queries';
import { mobileTheme } from '@/theme/tokens';

const QUESTION_CATEGORY_LABELS: ReadonlyArray<{ key: QuestionCategory; label: string }> = [
  { key: 'INSTRUCTION_CLARIFICATION', label: 'Instructions' },
  { key: 'MEDICATION_CONCERN', label: 'Medicines' },
  { key: 'APPOINTMENT_SCHEDULING', label: 'Visits' },
  { key: 'WRONG_INFO_REPORT', label: 'Correction' },
  { key: 'GENERAL', label: 'General' },
];

/**
 * Daily care checklist combining clinic-verified discharge tasks and personal
 * tasks, alongside persistent emergency notice and structured clinical Q&A.
 */
export default function TasksAndQuestionsScreen() {
  const queryClient = useQueryClient();
  const { actor, selectedEpisodeId } = useMobileAuth();

  const [category, setCategory] = useState<QuestionCategory>('INSTRUCTION_CLARIFICATION');
  const [startedWhen, setStartedWhen] = useState('');
  const [questionMessage, setQuestionMessage] = useState('');
  const [ackNotEmergency, setAckNotEmergency] = useState(false);

  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const myEpisodesQuery = useMyEpisodesQuery(Boolean(actor));
  const sharedEpisodesQuery = useSharedEpisodesQuery(Boolean(actor));
  const routinesQuery = usePersonalRoutinesQuery(Boolean(actor));

  const episodeId =
    selectedEpisodeId ??
    myEpisodesQuery.data?.[0]?.episodeId ??
    sharedEpisodesQuery.data?.[0]?.episodeId ??
    null;

  const carePlanQuery = useEpisodeCarePlanQuery(episodeId);
  const tasksQuery = useEpisodeTasksQuery(episodeId);

  const emergencyPhone = carePlanQuery.data?.liveData?.episode.emergencyPhone ?? '108';
  const facilityName = carePlanQuery.data?.liveData?.episode.facilityName ?? 'Clinic';

  const completeEpisodeTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await mobileApi.POST('/v1/tasks/{id}/patient-completion', {
        params: { path: { id: taskId } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
      });
      if (error) throw new Error('Could not mark task completed.');
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['mobile-episode-tasks', episodeId] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const completePersonalTaskMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const { error } = await mobileApi.POST('/v1/personal/routines/{id}/logs', {
        params: { path: { id: itemId } },
        body: {
          status: 'COMPLETED',
          scheduledForIso: new Date().toISOString(),
        },
      });
      if (error) throw new Error('Could not complete personal task.');
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['mobile-personal-routines'] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const createPersonalTaskMutation = useMutation({
    mutationFn: async () => {
      const { error } = await mobileApi.POST('/v1/personal/routines', {
        body: {
          kind: 'CARE_TASK',
          title: newTaskTitle.trim(),
          mealTiming: 'ANYTIME',
          reminderTimes: ['10:00'],
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          timezone: 'Asia/Kolkata',
          hideDetailsOnLockScreen: true,
          disclaimerAccepted: true,
        },
      });
      if (error) throw new Error('Please enter at least 2 characters for the task title.');
    },
    onSuccess: async () => {
      setNewTaskTitle('');
      setAddTaskOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['mobile-personal-routines'] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const submitQuestionMutation = useMutation({
    mutationFn: async () => {
      if (!episodeId) throw new Error('Link a hospital invite first to message a care team.');
      if (!ackNotEmergency) {
        throw new Error('Confirm that this question is not an emergency.');
      }
      const composed = startedWhen.trim()
        ? `Started: ${startedWhen.trim()}. ${questionMessage.trim()}`
        : questionMessage.trim();

      const { error } = await mobileApi.POST('/v1/episodes/{id}/questions', {
        params: { path: { id: episodeId } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
        body: {
          category,
          message: composed,
          emergencyNoticeAcknowledged: true,
        },
      });
      if (error) {
        throw new Error(
          (error as { message?: string } | undefined)?.message ?? 'Could not send question.',
        );
      }
    },
    onSuccess: async () => {
      setStartedWhen('');
      setQuestionMessage('');
      setAckNotEmergency(false);
      setFeedback('Question routed to your clinic care team queue.');
      await queryClient.invalidateQueries({ queryKey: ['mobile-episode-tasks', episodeId] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const personalCareTasks = (routinesQuery.data?.items ?? []).filter(
    (item) => item.kind === 'CARE_TASK',
  );
  const completedPersonalIds = new Set(
    (routinesQuery.data?.recentLogs ?? [])
      .filter((log) => log.status === 'COMPLETED')
      .map((log) => log.itemId),
  );
  const clinicTasks = tasksQuery.data?.tasks ?? [];
  const questions = tasksQuery.data?.questions ?? [];
  const tasksScopeBlocked = tasksQuery.error instanceof ForbiddenScopeError;

  return (
    <View style={styles.screen}>
      <WellnestHeader />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro eyebrow="A LITTLE PROGRESS, EVERY DAY" title="Tasks & questions" />

        <WellnestCard tone="white">
          <View style={styles.cardHeaderRow}>
            <VerificationBadge state="CLINICIAN_CONFIRMED" labelOverride="Clinic-verified" />
            <Pressable accessibilityRole="button" onPress={() => setAddTaskOpen(true)}>
              <Text style={styles.addTaskLink}>+ Add personal task</Text>
            </Pressable>
          </View>

          {tasksScopeBlocked ? (
            <Text style={styles.mutedText}>
              Tasks were excluded by the patient’s caregiver sharing permissions.
            </Text>
          ) : clinicTasks.length === 0 ? (
            <Text style={styles.mutedText}>
              No hospital tasks assigned yet for this episode.
            </Text>
          ) : (
            clinicTasks.map((task) => {
              const checked =
                task.status === 'PATIENT_COMPLETED' || task.status === 'STAFF_VERIFIED';
              return (
                <WellnestCheckboxRow
                  key={task.id}
                  title={task.title}
                  subtitle={task.description ?? `Owner: ${task.ownerType} · Status: ${task.status}`}
                  checked={checked}
                  disabled={checked || completeEpisodeTaskMutation.isPending}
                  onToggle={() => completeEpisodeTaskMutation.mutate(task.id)}
                />
              );
            })
          )}

          <Text style={styles.sectionDividerLabel}>Personal · Shared with your caregivers</Text>

          {personalCareTasks.length === 0 ? (
            <Text style={styles.mutedText}>No personal checklist items saved yet.</Text>
          ) : (
            personalCareTasks.map((item) => {
              const done = completedPersonalIds.has(item.id);
              return (
                <WellnestCheckboxRow
                  key={item.id}
                  title={item.title}
                  subtitle="Added by you"
                  checked={done}
                  disabled={done || completePersonalTaskMutation.isPending}
                  onToggle={() => completePersonalTaskMutation.mutate(item.id)}
                />
              );
            })
          )}
        </WellnestCard>

        <UrgentHelpBanner
          variant="expanded"
          emergencyPhone={emergencyPhone}
          facilityLabel={facilityName}
        />

        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

        <WellnestCard tone="white">
          <Text style={styles.formHeading}>Ask your care team</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
            {QUESTION_CATEGORY_LABELS.map((cat) => {
              const active = category === cat.key;
              return (
                <Pressable
                  key={cat.key}
                  onPress={() => setCategory(cat.key)}
                  style={[styles.catChip, active && styles.catChipActive]}
                >
                  <Text style={[styles.catText, active && styles.catTextActive]}>{cat.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <WellnestInput
            value={startedWhen}
            onChangeText={setStartedWhen}
            placeholder="When did it start? (e.g. This morning)"
            accessibilityLabel="When did the concern start"
          />

          <WellnestInput
            value={questionMessage}
            onChangeText={setQuestionMessage}
            multiline
            placeholder="Describe your non-urgent question for the clinic..."
            accessibilityLabel="Question details"
          />

          <WellnestCheckboxRow
            title="This is not an emergency"
            subtitle={`I will call ${emergencyPhone} for chest pain, bleeding, or breathing trouble`}
            checked={ackNotEmergency}
            onToggle={() => setAckNotEmergency(!ackNotEmergency)}
          />

          <WellnestButton
            label={submitQuestionMutation.isPending ? 'Sending...' : 'Send question'}
            disabled={
              !episodeId ||
              !ackNotEmergency ||
              questionMessage.trim().length < 5 ||
              submitQuestionMutation.isPending
            }
            onPress={() => submitQuestionMutation.mutate()}
          />
        </WellnestCard>

        {questions.length > 0 ? (
          <WellnestCard tone="white">
            <Text style={styles.formHeading}>{`Submitted Questions (${questions.length})`}</Text>
            {questions.map((q) => (
              <View key={q.id} style={styles.questionItem}>
                <View style={styles.questionTop}>
                  <Text style={styles.questionCat}>{q.category.replace(/_/g, ' ')}</Text>
                  <VerificationBadge
                    state={q.status === 'RESPONDED' || q.status === 'CLOSED' ? 'CLINICIAN_CONFIRMED' : 'STAFF_REVIEWED'}
                    labelOverride={q.status}
                  />
                </View>
                <Text style={styles.questionText}>{q.messageText}</Text>
                {q.responseText ? (
                  <View style={styles.replyBox}>
                    <Text style={styles.replyLabel}>Care team reply:</Text>
                    <Text style={styles.replyBody}>{q.responseText}</Text>
                  </View>
                ) : (
                  <Text style={styles.mutedText}>
                    {`Response SLA target: ${new Date(q.responseDueAt).toLocaleString('en-IN')}`}
                  </Text>
                )}
              </View>
            ))}
          </WellnestCard>
        ) : null}
      </ScrollView>

      <WellnestDialog
        visible={addTaskOpen}
        title="Add personal care task"
        subtitle="Personal tasks help you and invited family caregivers stay aligned."
        primaryLabel={createPersonalTaskMutation.isPending ? 'Saving...' : 'Save task'}
        primaryDisabled={newTaskTitle.trim().length < 2 || createPersonalTaskMutation.isPending}
        onPrimaryPress={() => createPersonalTaskMutation.mutate()}
        secondaryLabel="Cancel"
        onSecondaryPress={() => setAddTaskOpen(false)}
        onRequestClose={() => setAddTaskOpen(false)}
      >
        <WellnestInput
          value={newTaskTitle}
          onChangeText={setNewTaskTitle}
          placeholder="Example: Pack discharge folder for clinic visit"
          accessibilityLabel="Personal care task title"
        />
      </WellnestDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: mobileTheme.colors.canvas,
  },
  scrollContent: {
    paddingHorizontal: mobileTheme.spacing.screenHorizontal,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 11,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  addTaskLink: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  sectionDividerLabel: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
    borderTopWidth: 1,
    borderTopColor: mobileTheme.colors.border,
    paddingTop: 10,
    marginTop: 4,
  },
  mutedText: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
  },
  feedbackText: {
    fontFamily: mobileTheme.fonts.bodyMedium,
    fontSize: 13,
    color: mobileTheme.colors.teal,
  },
  formHeading: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 18,
    color: mobileTheme.colors.navy,
  },
  catRow: {
    gap: 6,
  },
  catChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: mobileTheme.colors.borderStrong,
    backgroundColor: mobileTheme.colors.canvas,
    justifyContent: 'center',
  },
  catChipActive: {
    backgroundColor: mobileTheme.colors.navy,
    borderColor: mobileTheme.colors.navy,
  },
  catText: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 13,
    color: mobileTheme.colors.navy,
  },
  catTextActive: {
    color: mobileTheme.colors.textInverse,
  },
  questionItem: {
    borderTopWidth: 1,
    borderTopColor: mobileTheme.colors.border,
    paddingTop: 10,
    gap: 6,
  },
  questionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  questionCat: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 12,
    color: mobileTheme.colors.teal,
  },
  questionText: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    color: mobileTheme.colors.navy,
  },
  replyBox: {
    backgroundColor: mobileTheme.colors.mint,
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  replyLabel: {
    fontFamily: mobileTheme.fonts.bodySemiBold,
    fontSize: 12,
    color: mobileTheme.colors.teal,
  },
  replyBody: {
    fontFamily: mobileTheme.fonts.bodyRegular,
    fontSize: 14,
    color: mobileTheme.colors.navy,
  },
});
