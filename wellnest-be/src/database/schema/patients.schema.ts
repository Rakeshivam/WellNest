import { pgTable, uuid, text, timestamp, integer, jsonb } from 'drizzle-orm/pg-core';
import { facilities } from './facilities.schema';
import { users } from './users.schema';

export const patientLinks = pgTable('patient_links', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  externalPatientRef: text('external_patient_ref').notNull(),
  abhaAddressHash: text('abha_address_hash'),
  verificationState: text('verification_state').default('UNVERIFIED').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const caregiverGrants = pgTable('caregiver_grants', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id').references(() => facilities.id, { onDelete: 'restrict' }),
  patientLinkId: uuid('patient_link_id').references(() => patientLinks.id, { onDelete: 'cascade' }),
  ownerUserId: uuid('owner_user_id').references(() => users.id, { onDelete: 'cascade' }),
  caregiverUserId: uuid('caregiver_user_id'),
  caregiverName: text('caregiver_name').notNull(),
  caregiverContact: text('caregiver_contact').notNull(),
  scopes: jsonb('scopes').$type<string[]>().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const consentRecords = pgTable('consent_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  subjectId: uuid('subject_id').notNull(),
  facilityId: uuid('facility_id').references(() => facilities.id, { onDelete: 'restrict' }),
  purpose: text('purpose').notNull(),
  scope: text('scope').notNull(),
  grantedAt: timestamp('granted_at', { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
});

export const invitationTokens = pgTable('invitation_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  episodeId: uuid('episode_id').notNull(),
  targetRole: text('target_role').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  verificationHash: text('verification_hash').notNull(),
  pathway: text('pathway').default('Adult Care Transition').notNull(),
  failedAttempts: integer('failed_attempts').default(0).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
