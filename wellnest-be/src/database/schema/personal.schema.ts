import { pgTable, uuid, text, timestamp, jsonb, boolean } from 'drizzle-orm/pg-core';
import { users } from './users.schema';

export const personalRoutineItems = pgTable('personal_routine_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerUserId: uuid('owner_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(), // MEDICINE | CARE_TASK | APPOINTMENT
  title: text('title').notNull(),
  doseOrDetail: text('dose_or_detail'),
  mealTiming: text('meal_timing').default('ANYTIME').notNull(),
  sourceOrigin: text('source_origin').default('SELF_ENTERED').notNull(),
  reminderTimes: jsonb('reminder_times').$type<string[]>().notNull(),
  daysOfWeek: jsonb('days_of_week').$type<number[]>().notNull(),
  timezone: text('timezone').default('Asia/Kolkata').notNull(),
  hideDetailsOnLockScreen: boolean('hide_details_on_lock_screen').default(true).notNull(),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const personalRoutineLogs = pgTable('personal_routine_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  itemId: uuid('item_id')
    .notNull()
    .references(() => personalRoutineItems.id, { onDelete: 'cascade' }),
  ownerUserId: uuid('owner_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  scheduledFor: timestamp('scheduled_for', { withTimezone: true }).notNull(),
  status: text('status').notNull(), // TAKEN | COMPLETED | SNOOZED | SKIPPED
  actedAt: timestamp('acted_at', { withTimezone: true }).defaultNow().notNull(),
});
