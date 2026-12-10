## Summary

<!-- Briefly describe what this pull request changes and why. -->

## Affected Areas

- [ ] `wellnest-be` (NestJS API / BullMQ worker / Drizzle migrations)
- [ ] `wellnest-fe` (Next.js Patient, Clinician, Governance, or Super-Admin portal)
- [ ] `wellnest-mobile` (Expo React Native app)
- [ ] `packages/*` (`validation`, `contracts`, `design-tokens`)
- [ ] `infra/` / `docs/` / `.github/`

## Clinical Safety & Security Checklist

- [ ] **No PHI/PII or Secrets:** Verified no real patient data, keys, or `.env` files are included.
- [ ] **Tenant & Policy Isolation:** All facility/user data queries remain scoped inside transaction-local RLS helpers (`runInTenantTransaction` / `runInUserTransaction`) and `PolicyGuard`.
- [ ] **Non-Diagnostic Boundary:** Changes preserve clinician sign-off gates and caregiver `Hide Medicines` restrictions.
- [ ] **OpenAPI Sync:** Ran `pnpm contracts:generate` if backend schemas or endpoints changed.
- [ ] **Bilingual Mobile Check:** Kept `en` and `hi` catalogs cleanly separated (`wellnest-mobile/src/lib/i18nCatalog.ts`).

## Verification

- [ ] `pnpm lint`
- [ ] `pnpm typecheck`
- [ ] `pnpm test`
- [ ] `pnpm build`
- [ ] `pnpm test:integration` / `pnpm test:e2e` (if applicable)
