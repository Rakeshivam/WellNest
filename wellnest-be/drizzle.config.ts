import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/database/schema/index.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://wellnest_owner:wellnest_dev_password@localhost:5432/wellnest_dev',
  },
  strict: true,
  verbose: true,
});
