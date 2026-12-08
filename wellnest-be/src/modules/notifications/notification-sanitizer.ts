export type NotificationTemplateKey =
  | 'CARE_PLAN_PUBLISHED'
  | 'CARE_PLAN_UPDATED'
  | 'TASK_REMINDER'
  | 'QUESTION_ANSWERED'
  | 'CAREGIVER_INVITE_RECEIVED';

export interface SafePushPayload {
  readonly title: string;
  readonly body: string;
  readonly data: {
    readonly templateKey: NotificationTemplateKey;
    readonly episodeId: string;
  };
}

const TEMPLATE_COPY: Record<NotificationTemplateKey, { title: string; body: string }> = {
  CARE_PLAN_PUBLISHED: {
    title: 'Wellnest Care Plan Ready',
    body: 'Your care team published an update to your care plan. Open Wellnest to review.',
  },
  CARE_PLAN_UPDATED: {
    title: 'Wellnest Plan Updated',
    body: 'You have an updated care plan version in Wellnest. Open the app to see changes.',
  },
  TASK_REMINDER: {
    title: 'Wellnest Reminder',
    body: 'You have an upcoming care transition task in Wellnest.',
  },
  QUESTION_ANSWERED: {
    title: 'Wellnest Care Team Update',
    body: 'Your care team responded to your submitted question. Open Wellnest to view.',
  },
  CAREGIVER_INVITE_RECEIVED: {
    title: 'Wellnest Caregiver Invitation',
    body: 'You were invited to coordinate care in Wellnest. Open the app to verify.',
  },
};

/**
 * Generates strictly generic lock-screen safe push payloads containing zero
 * diagnoses, medication names, patient names, or clinical details.
 */
export function buildPrivacySafePushPayload(params: {
  readonly templateKey: NotificationTemplateKey;
  readonly episodeId: string;
}): SafePushPayload {
  const copy = TEMPLATE_COPY[params.templateKey];
  return {
    title: copy.title,
    body: copy.body,
    data: {
      templateKey: params.templateKey,
      episodeId: params.episodeId,
    },
  };
}
