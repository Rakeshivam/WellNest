import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .url()
    .default('postgresql://wellnest_owner:wellnest_dev_password@localhost:5432/wellnest_dev'),
  REDIS_URL: z.string().default('redis://:wellnest_redis_dev@localhost:6379'),
  JWT_ACCESS_SECRET: z.string().min(32).default('dev-only-replace-with-32-char-min-access-secret-key'),
  JWT_REFRESH_SECRET: z.string().min(32).default('dev-only-replace-with-32-char-min-refresh-secret-key'),
  AUDIT_HMAC_SECRET: z.string().min(32).default('dev-only-replace-with-32-char-min-audit-hmac-secret'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  SMTP_HOST: z.string().default('127.0.0.1'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_SECURE: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') {
        const normalized = val.trim().toLowerCase();
        return normalized === 'true' || normalized === '1' || normalized === 'yes';
      }
      return false;
    }),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('Wellnest Care <no-reply@wellnest.local>'),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('ap-south-1'),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  LOCAL_STORAGE_DIR: z.string().default('.wellnest-storage'),
  EXPO_PUSH_URL: z.string().default('https://exp.host/--/api/v2/push/send'),
  CLAMAV_HOST: z.string().optional(),
  CLAMAV_PORT: z.coerce.number().int().min(1).max(65535).default(3310),
  INTEGRATION_WEBHOOK_SECRET: z
    .string()
    .min(16)
    .default('dev-only-wellnest-webhook-secret-2026'),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function loadEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;
  const localEnvPath = resolve(process.cwd(), '.env');
  if (existsSync(localEnvPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(localEnvPath);
  }
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  if (
    parsed.data.NODE_ENV === 'production' &&
    (parsed.data.JWT_ACCESS_SECRET.startsWith('dev-only-') ||
      parsed.data.AUDIT_HMAC_SECRET.startsWith('dev-only-') ||
      parsed.data.INTEGRATION_WEBHOOK_SECRET.startsWith('dev-only-'))
  ) {
    throw new Error('Development default secrets cannot be used in production.');
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}
