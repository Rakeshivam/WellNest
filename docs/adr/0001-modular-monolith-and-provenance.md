# ADR 0001: Modular Monolith, Provenance-First Snapshots & Tenant Isolation

- **Status:** Accepted
- **Date:** 2026-12-08

## Context
Wellnest handles sensitive post-discharge clinical plans, medication reconciliation lists, and patient-controlled caregiver grants. Prematurely splitting into microservices introduces distributed transaction fragility across plan publication, audit logging, and consent enforcement. Conversely, an unstructured monolith risks leaking tenant boundaries and silently mutating published clinical instructions.

## Decision
1. Build `wellnest-be` as a **strictly bounded modular monolith** (NestJS + Fastify + Drizzle ORM + PostgreSQL 16 + BullMQ), with a separate worker entrypoint (`src/worker.ts`) for asynchronous jobs.
2. Enforce **database-level immutability** (`BEFORE UPDATE OR DELETE` triggers) on published `care_plan_versions` and child clinical tables.
3. Enforce **PostgreSQL Row-Level Security (RLS)** on clinical tables scoped by request transaction context (`app.current_facility_id`, `app.current_actor_id`).
4. Enforce **ESLint module boundaries** so domain modules interact only via exported services or domain events.
5. Maintain **zero coupling** with any external product's database, auth tenant, or release pipeline.

## Consequences
- Single ACID transaction guarantees consistent plan publication + audit ledger + outbox enqueueing.
- Any module can later be extracted behind an internal interface without rewriting domain schemas.
