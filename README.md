# Wellnest

Patient-controlled care transitions, clinician-approved discharge plans, medication reconciliation, and scoped caregiver coordination.

> **Clinical Boundary:** Wellnest organizes clinician-approved instructions. It does not diagnose, prescribe, triage, or replace the treating care team.

## Workspace Layout

- `wellnest-be/` — NestJS 11 + Fastify modular monolith API + BullMQ background worker (`@wellnest/be`)
- `wellnest-fe/` — Next.js 15 App Router patient portal, clinician console & facility admin (`@wellnest/fe`)
- `wellnest-mobile/` — Expo React Native Android/iOS client (`@wellnest/mobile`)
- `packages/validation/` — Shared Zod schemas, clinical enums & safety policies (`@wellnest/validation`)
- `packages/design-tokens/` — Platform-neutral WCAG AA semantic & verification tokens (`@wellnest/design-tokens`)
- `packages/contracts/` — Auto-generated OpenAPI 3.1 TypeScript client (`@wellnest/contracts`)
- `infra/terraform/` — AWS Asia Pacific Mumbai (`ap-south-1`) IaC
- `docs/` — ADRs, clinical safety statements & security documentation

## Quick Start (One-Command Local Run)

```bash
# Start PostgreSQL (port 5433), check Redis (6379), and run Backend + Web together:
pnpm dev

# Optional: run Expo mobile app (Android emulator / Expo Go)
pnpm dev:mobile

# Optional: run BullMQ background worker
pnpm dev:worker

# Run database migrations + clinical safety triggers (first time / schema updates)
pnpm db:migrate

# Verification & OpenAPI sync
pnpm build
pnpm typecheck
pnpm lint
pnpm test
pnpm contracts:generate
```
