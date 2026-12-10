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
import { ListenButton } from '@/components/ui/ListenButton';
import { UrgentHelpBanner } from '@/components/ui/UrgentHelpBanner';
import { VerificationBadge } from '@/components/ui/VerificationBadge';
import { WellnestDialog } from '@/components/ui/WellnestDialog';
import { WellnestHeader } from '@/components/ui/WellnestHeader';
import { mobileApi } from '@/lib/api';
import { getLocaleTag, useMobileI18n } from '@/lib/i18n';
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

const QUESTION_CATEGORY_KEYS: readonly QuestionCategory[] = [
  'INSTRUCTION_CLARIFICATION',
  'MEDICATION_CONCERN',
  'APPOINTMENT_SCHEDULING',
  'WRONG_INFO_REPORT',
  'GENERAL',
];

/**
 * Daily care checklist combining clinic-verified discharge tasks and personal
 * tasks, voice read-aloud, persistent emergency notice, and structured care-team Q&A.
 */
export default function TasksAndQuestionsScreen() {
  const queryClient = useQueryClient();
  const { actor, selectedEpisodeId } = useMobileAuth();
  const { lang, copy } = useMobileI18n();
  const localeTag = getLocaleTag(lang);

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
  const facilityName = carePlanQuery.data?.liveData?.episode.facilityName ?? copy.common.clinicDefault;

  const completeEpisodeTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await mobileApi.POST('/v1/tasks/{id}/patient-completion', {
        params: { path: { id: taskId } },
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
      });
      if (error) throw new Error(copy.tasks.noClinicTasks);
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
      if (error) throw new Error(copy.tasks.noPersonalTasks);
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
      if (error) throw new Error(copy.tasks.addTaskPlaceholder);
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
      if (!episodeId) throw new Error(copy.tasks.linkCodeToAskHint);
      if (!ackNotEmergency) throw new Error(copy.tasks.notEmergencyTitle);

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
          (error as { message?: string } | undefined)?.message ?? copy.tasks.messagePlaceholder,
        );
      }
    },
    onSuccess: async () => {
      setStartedWhen('');
      setQuestionMessage('');
      setAckNotEmergency(false);
      setFeedback(copy.tasks.questionSentFeedback);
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

  const clinicTasksReadAloud = clinicTasks
    .map((t) => `${t.title}. ${t.description ?? ''}`)
    .join('. ');

  return (
    <View style={styles.screen}>
      <WellnestHeader />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro eyebrow={copy.tasks.eyebrow} title={copy.tasks.title} />

        <WellnestCard tone="white">
          <View style={styles.cardHeaderRow}>
            {episodeId ? (
              <VerificationBadge state="CLINICIAN_CONFIRMED" />
            ) : (
              <Text style={styles.sectionTitleCompact}>{copy.tasks.clinicChecklistTitle}</Text>
            )}
            <Pressable accessibilityRole="button" onPress={() => setAddTaskOpen(true)}>
              <Text style={styles.addTaskLink}>{copy.tasks.addPersonalTaskLink}</Text>
            </Pressable>
          </View>

          {clinicTasksReadAloud ? (
            <ListenButton textToRead={clinicTasksReadAloud} compact />
          ) : null}

          {episodeId ? (
            tasksScopeBlocked ? (
              <Text style={styles.mutedText}>{copy.tasks.tasksHiddenByPatient}</Text>
            ) : clinicTasks.length === 0 ? (
              <Text style={styles.mutedText}>{copy.tasks.noClinicTasks}</Text>
            ) : (
              clinicTasks.map((task) => {
                const checked =
                  task.status === 'PATIENT_COMPLETED' || task.status === 'STAFF_VERIFIED';
                return (
                  <WellnestCheckboxRow
                    key={task.id}
                    title={task.title}
                    subtitle={task.description ?? facilityName}
                    checked={checked}
                    disabled={checked || completeEpisodeTaskMutation.isPending}
                    onToggle={() => completeEpisodeTaskMutation.mutate(task.id)}
                  />
                );
              })
            )
          ) : null}

          <Text style={styles.sectionDividerLabel}>{copy.tasks.personalChecklistDivider}</Text>

          {personalCareTasks.length === 0 ? (
            <Text style={styles.mutedText}>{copy.tasks.noPersonalTasks}</Text>
          ) : (
            personalCareTasks.map((item) => {
              const done = completedPersonalIds.has(item.id);
              return (
                <WellnestCheckboxRow
                  key={item.id}
                  title={item.title}
                  subtitle={copy.tasks.addedByYou}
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

        {episodeId ? (
          <WellnestCard tone="white">
            <Text style={styles.formHeading}>{copy.tasks.askTeamTitle}</Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
              {QUESTION_CATEGORY_KEYS.map((key) => {
                const active = category === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setCategory(key)}
                    style={[styles.catChip, active && styles.catChipActive]}
                  >
                    <Text style={[styles.catText, active && styles.catTextActive]}>
                      {copy.tasks.categories[key]}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <WellnestInput
              value={startedWhen}
              onChangeText={setStartedWhen}
              placeholder={copy.tasks.startedPlaceholder}
              accessibilityLabel={copy.tasks.startedPlaceholder}
            />

            <WellnestInput
              value={questionMessage}
              onChangeText={setQuestionMessage}
              multiline
              placeholder={copy.tasks.messagePlaceholder}
              accessibilityLabel={copy.tasks.messagePlaceholder}
            />

            <WellnestCheckboxRow
              title={copy.tasks.notEmergencyTitle}
              subtitle={`${copy.tasks.notEmergencySubPrefix} ${emergencyPhone}`}
              checked={ackNotEmergency}
              onToggle={() => setAckNotEmergency(!ackNotEmergency)}
            />

            <WellnestButton
              label={submitQuestionMutation.isPending ? copy.common.sending : copy.tasks.sendQuestionBtn}
              disabled={
                !ackNotEmergency ||
                questionMessage.trim().length < 5 ||
                submitQuestionMutation.isPending
              }
              onPress={() => submitQuestionMutation.mutate()}
            />
          </WellnestCard>
        ) : (
          <WellnestCard tone="mint">
            <Text style={styles.formHeading}>{copy.tasks.askTeamTitle}</Text>
            <Text style={styles.mutedText}>{copy.tasks.linkCodeToAskHint}</Text>
          </WellnestCard>
        )}

        {questions.length > 0 ? (
          <WellnestCard tone="white">
            <Text style={styles.formHeading}>
              {`${copy.tasks.submittedQuestionsPrefix} (${questions.length})`}
            </Text>
            {questions.map((q) => {
              const responded = q.status === 'RESPONDED' || q.status === 'CLOSED';
              const statusText = responded
                ? lang === 'hi'
                  ? 'जवाब आ गया'
                  : 'Answered'
                : lang === 'hi'
                  ? 'टीम देख रही है'
                  : 'In review';
              return (
                <View key={q.id} style={styles.questionItem}>
                  <View style={styles.questionTop}>
                    <Text style={styles.questionCat}>
                      {copy.tasks.categories[q.category as QuestionCategory] ?? q.category}
                    </Text>
                    <VerificationBadge
                      state={responded ? 'CLINICIAN_CONFIRMED' : 'STAFF_REVIEWED'}
                      labelOverride={statusText}
                    />
                  </View>
                  <Text style={styles.questionText}>{q.messageText}</Text>
                  {q.responseText ? (
                    <View style={styles.replyBox}>
                      <View style={styles.cardHeaderRow}>
                        <Text style={styles.replyLabel}>{copy.tasks.replyLabel}</Text>
                        <ListenButton textToRead={q.responseText} compact />
                      </View>
                      <Text style={styles.replyBody}>{q.responseText}</Text>
                    </View>
                  ) : (
                    <Text style={styles.mutedText}>
                      {`${new Date(q.responseDueAt).toLocaleString(localeTag)}`}
                    </Text>
                  )}
                </View>
              );
            })}
          </WellnestCard>
        ) : null}
      </ScrollView>

      <WellnestDialog
        visible={addTaskOpen}
        title={copy.tasks.addTaskModalTitle}
        subtitle={copy.tasks.addTaskModalSub}
        primaryLabel={createPersonalTaskMutation.isPending ? copy.common.saving : copy.tasks.addTaskSubmit}
        primaryDisabled={newTaskTitle.trim().length < 2 || createPersonalTaskMutation.isPending}
        onPrimaryPress={() => createPersonalTaskMutation.mutate()}
        secondaryLabel={copy.common.cancel}
        onSecondaryPress={() => setAddTaskOpen(false)}
        onRequestClose={() => setAddTaskOpen(false)}
      >
        <WellnestInput
          value={newTaskTitle}
          onChangeText={setNewTaskTitle}
          placeholder={copy.tasks.addTaskPlaceholder}
          accessibilityLabel={copy.tasks.addTaskPlaceholder}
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
  sectionTitleCompact: {
    fontFamily: mobileTheme.fonts.headingBold,
    fontSize: 17,
    color: mobileTheme.colors.navy,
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
    gap: 4,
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
