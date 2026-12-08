# Wellnest Infrastructure (Terraform)

Target Region: **AWS Asia Pacific Mumbai (`ap-south-1`)** for India DPDP Rules 2025 & ABDM data residency.

## Environment Isolation
- `environments/dev` — Separate AWS account, synthetic fixtures only.
- `environments/staging` — Separate AWS account, synthetic fixtures + integration sandbox only.
- `environments/prod` — Isolated AWS account, Multi-AZ RDS PostgreSQL (KMS CMK + 35d PITR), private S3 + ClamAV scanning, ECS Fargate private subnets, CloudFront (static assets only) + AWS WAF.

> Production PHI/health data must never be copied to dev or staging.
