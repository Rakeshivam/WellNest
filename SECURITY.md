# Security & Clinical Safety Disclosure Policy

## Reporting a Vulnerability

If you discover a security vulnerability, tenant-isolation bypass, authentication
flaw, or clinical-safety invariant issue in Wellnest:

- **Please do NOT open a public GitHub issue.**
- Report privately via **GitHub Security Advisories** (`Security` tab -> `Report a vulnerability`) or email **rakeshkk589@gmail.com** with:
  - A clear description of the vulnerability and affected route/module
  - Minimal synthetic reproduction steps (never real patient records or live credentials)
  - Expected security invariant vs. observed behavior

We aim to acknowledge reports within **48 hours** and coordinate remediation before public disclosure.

---

## Security Architecture Highlights

Wellnest follows defense-in-depth across application, database, and infrastructure layers:

| Control | Implementation |
| :--- | :--- |
| **Tenant Isolation** | PostgreSQL Row-Level Security (RLS) on hospital-scoped tables bound via transaction-local `set_config('app.current_facility_id', ..., true)` & `set_config('app.current_actor_id', ..., true)` with fail-closed `NULLIF(..., '')` predicates. |
| **Clinical Plan Immutability** | Database `BEFORE UPDATE OR DELETE` triggers prevent modifying or deleting published `care_plan_versions` and child instructions, warning signs, follow-ups, or medication statements. |
| **Tamper-Evident Audit Ledger** | `audit_events` enforces an append-only DB trigger plus per-tenant HMAC-SHA256 hash chaining verified during governance export. |
| **Role & Staff MFA Enforcement** | `SYSTEM_ADMIN`, `FACILITY_ADMIN`, `CLINICIAN`, `PHARMACIST`, `COORDINATOR`, and `NURSE` logins require TOTP MFA; patient invites enforce two-identifier identity confirmation (`DOB` or encounter reference). |
| **Privacy Boundaries** | Caregiver `Hide Medicines` exclusion is enforced on API queries and PDF exports; lock-screen alerts apply `HIDE_MEDS_ON_LOCKSCREEN` redaction by default. |
| **Data Hygiene Rule** | Never commit `.env` files, cryptographic keys, real patient PHI, or production database dumps. Use synthetic seed fixtures only (`wellnest-be/src/database/seed.ts`). |

---

## Out-of-Scope & Clinical Boundary Notice

Wellnest organizes clinician-approved discharge instructions, verified medication lists, and recovery routines ([docs/clinical-safety/intended-use.md](docs/clinical-safety/intended-use.md)). It does **not** perform diagnosis, symptom triage, or automated dosing. Do not deploy seed credentials (`NODE_ENV !== 'production'`) or dev OTP preview mode in any internet-facing environment.
