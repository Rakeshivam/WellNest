# Wellnest Infrastructure (Terraform)

Target Region: **AWS Asia Pacific Mumbai (`ap-south-1`)** for India DPDP Rules 2025 & ABDM data residency.

## Module Architecture
- `modules/kms` — Customer-Managed Keys (CMKs) with automatic annual rotation for data-at-rest (RDS, Redis, S3, Secrets) and encrypted CloudWatch/VPC flow logs.
- `modules/vpc` — Multi-AZ VPC across `ap-south-1a/b/c` with public ALB subnets, private ECS Fargate app subnets, isolated DB/Redis subnets (no internet route), S3 gateway endpoint, encrypted flow logs, and least-privilege security groups.
- `modules/s3_documents` — Private clinical document storage enforcing KMS SSE, public access blocks, object versioning, TLS-only bucket policy, and Glacier Instant Retrieval archival.
- `modules/rds_postgres` — PostgreSQL 16 with `rds.force_ssl = 1`, KMS encryption, Secrets Manager credential rotation, Multi-AZ failover, and 35-day PITR in production.
- `modules/redis` — ElastiCache Redis 7 with at-rest KMS encryption, TLS in-transit encryption, and Secrets Manager auth token storage for BullMQ queues and JWT revocation state.
- `modules/ecs_fargate` — Private ECS Fargate services (`api`, `worker`, `web`), public ALB routing (`/v1/*` and `/docs*` to API, default to Next.js Web), IAM roles, Secrets Manager runtime secrets, and CPU target-tracking autoscaling.

## Environment Isolation
- `environments/dev` — Separate AWS account, synthetic fixtures only.
- `environments/staging` — Separate AWS account, Multi-AZ RDS/Redis, synthetic fixtures + ABDM/FHIR sandbox integrations.
- `environments/prod` — Isolated AWS account with 35-day PITR Multi-AZ RDS, deletion protection, TLS 1.3 ALB + AWS WAFv2 managed OWASP/SQLi rules, and ECS Fargate autoscaling.

> Production PHI/health data must never be copied to dev or staging.

## Validation & Planning
```bash
cd infra/terraform/environments/dev
terraform init -backend=false
terraform validate
```
