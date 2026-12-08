import { pgTable, uuid, text, timestamp, boolean, jsonb } from 'drizzle-orm/pg-core';
import { careTeams, facilities, staffUsers } from './facilities.schema';
import { careEpisodes, carePlanVersions } from './episodes.schema';

export interface QuestionInternalNote {
  readonly actorName: string;
  readonly note: string;
  readonly createdAt: string;
}

export const tasks = pgTable('tasks', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  episodeId: uuid('episode_id')
    .notNull()
    .references(() => careEpisodes.id, { onDelete: 'restrict' }),
  planVersionId: uuid('plan_version_id')
    .notNull()
    .references(() => carePlanVersions.id, { onDelete: 'restrict' }),
  title: text('title').notNull(),
  description: text('description'),
  ownerType: text('owner_type').notNull(), // PATIENT | CAREGIVER | STAFF
  status: text('status').default('PENDING').notNull(),
  dueAt: timestamp('due_at', { withTimezone: true }),
  completionActorId: uuid('completion_actor_id'),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const questions = pgTable('questions', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  episodeId: uuid('episode_id')
    .notNull()
    .references(() => careEpisodes.id, { onDelete: 'restrict' }),
  submittedBy: uuid('submitted_by').notNull(),
  category: text('category').notNull(),
  messageText: text('message_text').notNull(),
  emergencyNoticeAcknowledged: boolean('emergency_notice_acknowledged').default(false).notNull(),
  queueId: text('queue_id').notNull(),
  priority: text('priority').default('NORMAL').notNull(),
  assignedTeamId: uuid('assigned_team_id').references(() => careTeams.id),
  assignedStaffId: uuid('assigned_staff_id').references(() => staffUsers.id),
  internalNotes: jsonb('internal_notes').$type<QuestionInternalNote[]>().default([]).notNull(),
  status: text('status').default('OPEN').notNull(),
  responseText: text('response_text'),
  respondedBy: uuid('responded_by'),
  responseDueAt: timestamp('response_due_at', { withTimezone: true }).notNull(),
  respondedAt: timestamp('responded_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
