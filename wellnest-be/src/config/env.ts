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
      parsed.data.AUDIT_HMAC_SECRET.startsWith('dev-only-'))
  ) {
    throw new Error('Development default secrets cannot be used in production.');
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}
