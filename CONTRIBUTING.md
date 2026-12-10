# Contributing to Wellnest

Thank you for your interest in contributing to **Wellnest**! Please review these guidelines before opening an issue or pull request.

## Ground Rules

1. **Synthetic Data Only:** Never submit real patient records, medical files, PHI/PII, secrets, or `.env` files in issues, pull requests, screenshots, or tests.
2. **Respect Clinical Boundaries:** Keep Wellnest strictly non-diagnostic and non-prescribing ([docs/clinical-safety/intended-use.md](docs/clinical-safety/intended-use.md)). Never auto-merge clinical medication discrepancies or auto-confirm unverified FHIR imports.
3. **Preserve Module & Tenant Isolation:**
   - Follow [ADR 0001](docs/adr/0001-modular-monolith-and-provenance.md): do not bypass `DatabaseService.runInTenantTransaction` / `runInUserTransaction` or `PolicyGuard`.
   - Maintain ESLint module boundaries in `wellnest-be`.
   - Keep `en` and `hi` mobile translations strictly separated without mixed-language strings in `wellnest-mobile/src/lib/i18nCatalog.ts`.

---

## Local Development Setup

### Prerequisites
- **Node.js `>= 22`** and **pnpm `>= 10`** (`pnpm@12.26.0`)
- Docker (for Compose Postgres/Redis/Mailpit) or local PostgreSQL + Redis

### Workflow
```bash
# 1. Install workspace dependencies
pnpm install

# 2. Configure environment
cp wellnest-be/.env.example wellnest-be/.env

# 3. Start PostgreSQL, Redis, Mailpit and run migrations + seed
pnpm infra:up
pnpm db:migrate
pnpm db:seed

# 4. Run Backend API (:4000) + Next.js Web (:3000)
pnpm dev
```

---

## Branch & Pull Request Conventions

- Target PRs to the **`dev`** branch (keep `prod` and `prod-backup` strictly for verified integration milestones).
- Use clear semantic commit prefixes (`feat(...)`, `fix(...)`, `docs(...)`, `test(...)`, `refactor(...)`).
- If you modify backend request/response schemas or Swagger DTOs, regenerate contracts and commit the synced files:
  ```bash
  pnpm contracts:generate
  ```

---

## Required Checks Before Opening a PR

Matches [.github/workflows/ci.yml](.github/workflows/ci.yml):

```bash
pnpm build             # Build shared packages, NestJS API, and Next.js Web
pnpm lint              # ESLint + module boundary enforcement
pnpm typecheck         # TypeScript strict mode across all workspace packages
pnpm test              # Vitest unit suites (validation, BE, FE, Mobile)
pnpm test:integration  # PostgreSQL RLS + Redis + FHIR R4 + Audit Ledger suite
pnpm test:e2e          # Playwright end-to-end tests
```
