import { pgTable, uuid, text, timestamp, jsonb } from 'drizzle-orm/pg-core';
import { facilities, staffUsers } from './facilities.schema';
import { carePlanVersions } from './episodes.schema';

export interface MedicationStructuredPayload {
  name: string;
  strength?: string;
  dose?: string;
  route?: string;
  frequency?: string;
  duration?: string;
}

export const medicationStatements = pgTable('medication_statements', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  planVersionId: uuid('plan_version_id')
    .notNull()
    .references(() => carePlanVersions.id, { onDelete: 'restrict' }),
  listBucket: text('list_bucket').notNull(), // HOME | DISCHARGE | RECONCILED
  reconciliationAction: text('reconciliation_action'), // CONTINUE | MODIFY | STOP | NEW
  rawSourceText: text('raw_source_text').notNull(),
  structuredFields: jsonb('structured_fields').$type<MedicationStructuredPayload>().notNull(),
  verificationState: text('verification_state').default('UNVERIFIED').notNull(),
  verifierId: uuid('verifier_id').references(() => staffUsers.id),
  verifierRole: text('verifier_role'),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  sourceDocumentId: uuid('source_document_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const medicationDiscrepancies = pgTable('medication_discrepancies', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => facilities.id, { onDelete: 'restrict' }),
  planVersionId: uuid('plan_version_id')
    .notNull()
    .references(() => carePlanVersions.id, { onDelete: 'restrict' }),
  homeStatementId: uuid('home_statement_id').references(() => medicationStatements.id),
  dischargeStatementId: uuid('discharge_statement_id').references(() => medicationStatements.id),
  discrepancyType: text('discrepancy_type').notNull(),
  resolutionState: text('resolution_state').default('OPEN').notNull(),
  resolvedBy: uuid('resolved_by').references(() => staffUsers.id),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  resolutionNote: text('resolution_note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
