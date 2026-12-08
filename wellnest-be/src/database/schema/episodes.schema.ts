import { pgTable, uuid, text, timestamp, integer } from 'drizzle-orm/pg-core';
import { careTeams, facilities, staffUsers } from './facilities.schema';
import { patientLinks } from './patients.schema';

export const careEpisodes = pgTable('care_episodes', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  patientLinkId: uuid('patient_link_id')
    .notNull()
    .references(() => patientLinks.id, { onDelete: 'restrict' }),
  encounterRef: text('encounter_ref').notNull(),
  pathway: text('pathway').notNull(),
  responsibleTeamId: uuid('responsible_team_id').references(() => careTeams.id),
  assignedStaffId: uuid('assigned_staff_id').references(() => staffUsers.id),
  status: text('status').default('ACTIVE_INPATIENT').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
});

export const carePlans = pgTable('care_plans', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  episodeId: uuid('episode_id')
    .notNull()
    .unique()
    .references(() => careEpisodes.id, { onDelete: 'restrict' }),
  currentVersionId: uuid('current_version_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const carePlanVersions = pgTable('care_plan_versions', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  planId: uuid('plan_id')
    .notNull()
    .references(() => carePlans.id, { onDelete: 'restrict' }),
  versionNumber: integer('version_number').notNull(),
  supersedesVersionId: uuid('supersedes_version_id'),
  reasonForVisitApproved: text('reason_for_visit_approved').notNull(),
  sourceRef: text('source_ref').notNull(),
  language: text('language').default('en').notNull(),
  verificationState: text('verification_state').notNull(),
  authorId: uuid('author_id')
    .notNull()
    .references(() => staffUsers.id),
  reviewerId: uuid('reviewer_id').references(() => staffUsers.id),
  changeSummary: text('change_summary'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const instructions = pgTable('instructions', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  planVersionId: uuid('plan_version_id')
    .notNull()
    .references(() => carePlanVersions.id, { onDelete: 'restrict' }),
  category: text('category').notNull(),
  approvedText: text('approved_text').notNull(),
  sourceRef: text('source_ref').notNull(),
  verificationState: text('verification_state').notNull(),
  verifiedBy: uuid('verified_by').references(() => staffUsers.id),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  displayOrder: integer('display_order').notNull(),
});

export const warningSigns = pgTable('warning_signs', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  planVersionId: uuid('plan_version_id')
    .notNull()
    .references(() => carePlanVersions.id, { onDelete: 'restrict' }),
  approvedText: text('approved_text').notNull(),
  actionText: text('action_text').notNull(),
  contactRoute: text('contact_route').notNull(),
  displayOrder: integer('display_order').notNull(),
});

export const followUps = pgTable('follow_ups', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  planVersionId: uuid('plan_version_id')
    .notNull()
    .references(() => carePlanVersions.id, { onDelete: 'restrict' }),
  providerRef: text('provider_ref').notNull(),
  locationText: text('location_text').notNull(),
  appointmentAt: timestamp('appointment_at', { withTimezone: true }),
  bookingStatus: text('booking_status').notNull(),
  contactInstructions: text('contact_instructions').notNull(),
  sourceRef: text('source_ref').notNull(),
});

export const patientAcknowledgements = pgTable('patient_acknowledgements', {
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
  actorId: uuid('actor_id').notNull(),
  actorRole: text('actor_role').notNull(),
  status: text('status').notNull(),
  note: text('note'),
  acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }).defaultNow().notNull(),
});
