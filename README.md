# Wellnest — Patient-Controlled Clinical Care Transitions & Recovery Platform

> **Clinical Boundary:** Wellnest organizes clinician-approved discharge instructions, verified medication lists, and patient recovery routines. It is **not** an Electronic Health Record (EHR), diagnostic tool, clinical triage engine, or prescribing service ([Clinical Safety Intended Use](docs/clinical-safety/intended-use.md)).

**Wellnest** bridges the post-discharge safety gap between hospital teams, patients, and family caregivers. Built as a **contract-first TypeScript monorepo**, it spans a **NestJS 11 + Fastify** modular monolith API, **BullMQ** async workers, **Next.js 15** Web portals (Patient, Clinician, Governance, and Multi-Tenant Super Admin), an **Expo React Native** mobile app (Android/iOS/Web with pure **English ↔ हिन्दी** toggle and voice read-aloud), and **AWS `ap-south-1` Terraform IaC**.

---

## Core Product & Engineering Pillars

| Capability | Engineering Implementation |
| :--- | :--- |
| **Dual-Mode Care Platform** | Supports both **Personal Care** (Phone/Email OTP self-signup, personal medicines & daily routines) and **Verified Clinic Mode** (hospital invite + 2-identifier gate unlocking doctor-confirmed plans & printable PDFs). |
| **Multi-Tenant Isolation (`/admin`)** | Strict hospital isolation enforced via **PostgreSQL Row-Level Security (RLS)** session contexts (`app.current_facility_id`, `app.current_actor_id`), mandatory **TOTP MFA** across `SYSTEM_ADMIN`, `FACILITY_ADMIN`, `CLINICIAN`, `PHARMACIST`, `COORDINATOR`, and `NURSE`. |
| **Clinician Authoring & Reconciliation (`/clinician`)** | Two-identifier patient gate before record unlock, OCR source document provenance viewer (`p2 · R04`), snapshot version diff comparison, and 3-column **Home vs. Discharge Medication Reconciliation** with discrepancy resolution before publishing. |
| **Database-Level Immutability & Audit (`/governance`)** | `BEFORE UPDATE OR DELETE` PostgreSQL triggers lock published `care_plan_versions` and append-only `audit_events`, backed by a **HMAC-SHA256 hash chain** verified per facility and exportable as signed audit bundles + Break-Glass emergency review workflows. |
| **Accessible Mobile Experience (`wellnest-mobile`)** | Pure **English ↔ हिन्दी** switching, `Morning / Afternoon / Evening / Night` dose pills, on-device audio read-aloud (`Listen / सुनें`), AES-GCM encrypted offline plan snapshots, and privacy-first lock-screen masking (`HIDE_MEDS_ON_LOCKSCREEN`). |
| **Scoped Caregiver Coordination** | Patients invite family members with independent toggles (`View Care Plan`, `Help with Tasks`, `Hide Medicines`) enforced at API & PDF generation boundaries, with instant revocation. |
| **Async Workers, Documents & FHIR R4** | **BullMQ** queues for SLA escalations & Mailpit SMTP OTP/notification dispatch, checksum-verified document storage (`S3` / local encrypted store), `PDFKit` care summaries, and signed **FHIR R4 / ABDM** bundle ingestion staging (`IMPORTED_UNVERIFIED`). |

---

## Visual Tour

### Public Entry, Dual-Mode Auth & Patient Web Portal
<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/01-landing-hero.png" alt="Wellnest Landing Hero" />
      <p align="center"><sub><strong>Public Landing (<code>/</code>):</strong> Clear patient & hospital entry points</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/02-auth-split-login.png" alt="Hospital Staff MFA Sign-In" />
      <p align="center"><sub><strong>Split Auth (<code>/login</code>):</strong> Patient OTP & facility-scoped TOTP MFA login</sub></p>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <img src="docs/screenshots/09-patient-web-portal.png" alt="Patient Web Portal Home Overview" />
      <p align="center"><sub><strong>Patient Web Portal (<code>/patient</code>):</strong> Clinician-verified care summary, receipts, emergency line banner & caregiver scope controls</sub></p>
    </td>
  </tr>
</table>

### Multi-Tenant Super Admin Control Plane (`/admin`)
<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/03-super-admin-tenants.png" alt="Multi-Tenant Hospital Registry" />
      <p align="center"><sub><strong>Hospital Tenants Registry:</strong> Multi-tenant facility creation, duty routing & status lifecycle</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/04-super-admin-sysops.png" alt="Developer and System Ops Telemetry" />
      <p align="center"><sub><strong>Developer & System Ops:</strong> Live DB/Redis health, audit ledger volume, FHIR/ABDM webhook counters & storage telemetry</sub></p>
    </td>
  </tr>
</table>

### Clinician Transitions Console & Audit Governance (`/clinician`, `/governance`)
<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/05-clinician-workqueue.png" alt="Discharge Work Queue" />
      <p align="center"><sub><strong>Discharge Work Queue:</strong> Two-identifier identity gate & SLA tracking</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/06-clinician-plan-editor.png" alt="Plan Editor and OCR Provenance" />
      <p align="center"><sub><strong>Source-Linked Plan Editor:</strong> Side-by-side OCR PDF coordinates & structured patient instructions</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/07-clinician-med-recon.png" alt="Medication Reconciliation" />
      <p align="center"><sub><strong>Medication Reconciliation:</strong> Home vs. Discharge discrepancy detection & pharmacist resolution</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/08-governance-audit-ledger.png" alt="Governance Audit Ledger" />
      <p align="center"><sub><strong>Immutable Audit Ledger:</strong> Append-only HMAC hash-chain integrity & emergency break-glass log</sub></p>
    </td>
  </tr>
</table>

### Accessible Bilingual Mobile App (`wellnest-mobile` — Android / iOS / Web)
<table>
  <tr>
    <td width="25%">
      <img src="docs/screenshots/10-mobile-onboarding-en.png" alt="Mobile Onboarding Guided Step" />
      <p align="center"><sub><strong>Guided Onboarding:</strong> Clear Hospital vs. Personal choice</sub></p>
    </td>
    <td width="25%">
      <img src="docs/screenshots/11-mobile-home-en.png" alt="Mobile Home English" />
      <p align="center"><sub><strong>Patient Home (EN):</strong> Next Dose, Audio Listen & Doctor Plan</sub></p>
    </td>
    <td width="25%">
      <img src="docs/screenshots/12-mobile-home-hi.png" alt="Mobile Home Pure Hindi" />
      <p align="center"><sub><strong>Pure हिन्दी Mode:</strong> One-tap EN ↔ हिन्दी toggle & सुनें audio</sub></p>
    </td>
    <td width="25%">
      <img src="docs/screenshots/13-mobile-medications-en.png" alt="Mobile Medications Schedule" />
      <p align="center"><sub><strong>Medications & Privacy:</strong> Daily log, lock-screen masking & pharmacist notices</sub></p>
    </td>
  </tr>
</table>

---

## System Architecture

```mermaid
flowchart TD
  Patient["Patient & Caregiver Web (Next.js 15)"] --> API["Backend API (NestJS 11 + Fastify)"]
  Mobile["Mobile Client (Expo React Native + AES-GCM Cache)"] --> API
  Clinician["Clinician / Governance / Super-Admin Portals"] --> API
  EHR["External EHR / ABDM (Signed FHIR R4 Webhook)"] --> API

  API --> Policy["PolicyGuard + Tenant RLS Context"]
  Policy --> PG["PostgreSQL 16 (RLS + Immutability Triggers)"]
  Policy --> Storage["Document Storage (AWS S3 + KMS / Local Encrypted)"]
  Policy --> Redis["Redis 7 + BullMQ Queues"]

  Redis --> Worker["Async Worker (src/worker.ts)"]
  Worker --> SMTP["Mailpit / SMTP Relay"]
  Worker --> PG
  API --> Audit["HMAC-SHA256 Hash-Chained Audit Ledger"]
  Audit --> PG
```

For full architectural rationale, see [ADR 0001: Modular Monolith, Provenance-First Snapshots & Tenant Isolation](docs/adr/0001-modular-monolith-and-provenance.md).

---

## Monorepo Workspace Layout

| Package / Path | Stack & Responsibility |
| :--- | :--- |
| `wellnest-be/` | **NestJS 11 + Fastify** API + **Drizzle ORM** + PostgreSQL triggers/RLS + **BullMQ** worker (`@wellnest/be`) across 14 domain modules (`identity-auth`, `platform-admin`, `facility-tenancy`, `care-episodes`, `care-plans`, `medication-reconciliation`, `patient-consent`, `personal-routine`, `tasks-questions`, `notifications`, `documents`, `integrations`, `audit-ledger`, `health`) |
| `wellnest-fe/` | **Next.js 15 App Router** + React 19 + TanStack Query + Tailwind CSS (`@wellnest/fe`) serving `/`, `/login`, `/invite`, `/pilot-request`, `/patient`, `/clinician`, `/governance`, `/admin` |
| `wellnest-mobile/` | **Expo React Native** Android/iOS/Web client (`@wellnest/mobile`) with Zod/TanStack Query, pure EN ↔ हिन्दी catalog, `expo-speech` voice read-aloud, and AES-GCM offline plan storage |
| `packages/validation/` | Shared `Zod` schemas, clinical enums, strict OTP/phone validation, and RBAC/policy contracts (`@wellnest/validation`) |
| `packages/contracts/` | Auto-generated **OpenAPI 3.1** specification (`openapi.json`) & `openapi-typescript` typed client (`@wellnest/contracts`) |
| `packages/design-tokens/` | Platform-neutral WCAG AA color, typography, and verification semantic tokens (`@wellnest/design-tokens`) |
| `infra/terraform/` | **AWS `ap-south-1`** Infrastructure as Code (`vpc`, `kms`, `rds_postgres`, `redis`, `s3_documents`, `ecs_fargate` across `dev`/`staging`/`prod`) — see [infra/terraform/README.md](infra/terraform/README.md) |
| `e2e/` | Automated **Playwright** end-to-end platform workflows covering landing/pilot submission, OTP self-signup, clinician MFA + FHIR R4 staging, and Super Admin multi-tenant control |

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js >= 22**, **pnpm >= 10** (`pnpm@12.26.0`)
- **Docker** (`docker compose up -d` for PostgreSQL 16 + Redis 7 + Mailpit), **or** local PostgreSQL 16/18 + Redis

### 1. Install & Configure
```bash
pnpm install
cp wellnest-be/.env.example wellnest-be/.env
```

### 2. Start Backing Services, Migrate & Seed
```bash
# Option A: Docker Compose (Postgres 5432, Redis 6379, Mailpit 1025/8025)
pnpm infra:up

# Option B: Isolated local cluster script (uses PostgreSQL on 5433)
pnpm db:local:start

# Run Drizzle migrations + PostgreSQL clinical safety triggers + dev seed
pnpm db:migrate
pnpm db:seed
```

### 3. Run Backend, Web & Mobile
```bash
# Backend API (:4000) + Next.js Web (:3000) + local DB orchestration
pnpm dev

# Optional: BullMQ async worker (SLA escalation & Mailpit/push jobs)
pnpm dev:worker

# Optional: Expo Mobile Web preview (:8081) or Expo Go
pnpm web
pnpm dev:mobile
```

---

## Local Development Seed Credentials (`NODE_ENV !== 'production'`)

> Seeded synthetic fixtures generated by [wellnest-be/src/database/seed.ts](wellnest-be/src/database/seed.ts) for local exploration only. Never reuse seed credentials or TOTP secrets outside local development.

| Role | Portal Route | Identifier / Email | Password | TOTP Secret |
| :--- | :--- | :--- | :--- | :--- |
| **Platform Super-Admin (`SYSTEM_ADMIN`)** | `/admin` | `dev.admin@wellnest.local` | `WellnestDoc#2026` | `JBSWY3DPEHPK3PXP` |
| **Clinician (`CLINICIAN`)** | `/login?mode=staff` -> `/clinician` | `dr.rao@wellnest.local` (slug: `wellnest-pilot`) | `WellnestDoc#2026` | `JBSWY3DPEHPK3PXP` |
| **Pharmacist (`PHARMACIST`)** | `/login?mode=staff` -> `/clinician` | `priya.shah@wellnest.local` (slug: `wellnest-pilot`) | `WellnestDoc#2026` | `JBSWY3DPEHPK3PXP` |
| **Facility Admin (`FACILITY_ADMIN`)** | `/login?mode=staff` -> `/governance` | `olivia.chen@wellnest.local` (slug: `wellnest-pilot`) | `WellnestDoc#2026` | `JBSWY3DPEHPK3PXP` |
| **Patient Clinic Invite** | `/invite` or Mobile Step 1 | Code: `WN-PILOT-1002` | DOB Verify: `1958-03-14` | Sign in with OTP (`Mailpit :8025` or dev preview) |

---

## Verification & Quality Checks

Full CI pipeline defined in [.github/workflows/ci.yml](.github/workflows/ci.yml):

```bash
pnpm build             # Build shared packages, NestJS API, and Next.js production bundle
pnpm lint              # ESLint + eslint-plugin-boundaries module isolation checks
pnpm typecheck         # Strict TypeScript checks across all 6 packages
pnpm test              # Vitest unit suites (validation policies, FE API client, Mobile i18n/crypto, BE domain/filters)
pnpm test:integration  # Real PostgreSQL RLS + Redis + FHIR R4 + PDFKit + Audit hash-chain integration suite
pnpm test:e2e          # Playwright end-to-end UI flows across landing, patient OTP, clinician console, and /admin
pnpm contracts:generate # Sync OpenAPI 3.1 schema + typed client
```

---

## Community, Security & License

- **License:** [MIT License](LICENSE) — Copyright (c) 2026 **Rakesh Kushwaha** ([GitHub](https://github.com/Rakeshivam/WellNest))
- **Security Policy:** [SECURITY.md](SECURITY.md) — Responsible disclosure & clinical safety boundaries
- **Contributing Guide:** [CONTRIBUTING.md](CONTRIBUTING.md) — Setup, contract sync, and PR checklists
- **Code of Conduct:** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — Contributor Covenant v2.1
