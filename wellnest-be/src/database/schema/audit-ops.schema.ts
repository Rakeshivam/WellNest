import { pgTable, uuid, text, timestamp, integer, jsonb, uniqueIndex } from 'drizzle-orm/pg-core';
import { facilities, staffUsers } from './facilities.schema';

export const auditEvents = pgTable('audit_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  actorId: uuid('actor_id').notNull(),
  actorRole: text('actor_role').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id').notNull(),
  action: text('action').notNull(),
  requestId: text('request_id').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}).notNull(),
  prevHash: text('prev_hash').notNull(),
  eventHash: text('event_hash').notNull(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull(),
});

export const documentAssets = pgTable('document_assets', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  episodeId: uuid('episode_id').notNull(),
  title: text('title').default('Discharge Summary Document').notNull(),
  mimeType: text('mime_type').default('application/pdf').notNull(),
  contentText: text('content_text'),
  s3Key: text('s3_key').notNull().unique(),
  sha256Checksum: text('sha256_checksum').notNull(),
  clamavStatus: text('clamav_status').default('PENDING').notNull(),
  uploadedBy: uuid('uploaded_by').notNull(),
  retentionExpiresAt: timestamp('retention_expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const notificationDeliveries = pgTable('notification_deliveries', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id').references(() => facilities.id, { onDelete: 'restrict' }),
  episodeId: uuid('episode_id'),
  recipientUserId: uuid('recipient_user_id'),
  channel: text('channel').notNull(), // PUSH | SMS | EMAIL
  templateKey: text('template_key').notNull(),
  status: text('status').default('QUEUED').notNull(),
  providerMessageId: text('provider_message_id'),
  errorMessage: text('error_message'),
  retryCount: integer('retry_count').default(0).notNull(),
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const breakGlassAccesses = pgTable('break_glass_accesses', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  adminUserId: uuid('admin_user_id')
    .notNull()
    .references(() => staffUsers.id),
  episodeId: uuid('episode_id').notNull(),
  reasonCode: text('reason_code').notNull(),
  justification: text('justification').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  reviewedBy: uuid('reviewed_by').references(() => staffUsers.id),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const idempotencyRecords = pgTable('idempotency_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  scopeKey: text('scope_key').notNull().unique(),
  requestHash: text('request_hash').notNull(),
  responseStatus: integer('response_status').notNull(),
  responseBody: jsonb('response_body').$type<Record<string, unknown>>().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const hospitalPilotRequests = pgTable('hospital_pilot_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  hospitalName: text('hospital_name').notNull(),
  pathway: text('pathway').notNull(),
  safetyLeadName: text('safety_lead_name').notNull(),
  safetyLeadWorkEmail: text('safety_lead_work_email').notNull(),
  status: text('status').default('NEW').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const integrationEvents = pgTable(
  'integration_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    facilityId: uuid('facility_id')
      .notNull()
      .references(() => facilities.id, { onDelete: 'restrict' }),
    sourceSystem: text('source_system').notNull(), // FHIR_R4 | ABDM_HIP | EHR_WEBHOOK
    deliveryId: text('delivery_id').notNull(),
    eventType: text('event_type').notNull(),
    externalPatientRef: text('external_patient_ref'),
    encounterRef: text('encounter_ref'),
    episodeId: uuid('episode_id'),
    planVersionId: uuid('plan_version_id'),
    status: text('status').default('PROCESSED').notNull(),
    payloadDigest: text('payload_digest').notNull(),
    summary: jsonb('summary').$type<Record<string, unknown>>().default({}).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('integration_events_facility_delivery_uq').on(
      table.facilityId,
      table.sourceSystem,
      table.deliveryId,
    ),
  ],
);
