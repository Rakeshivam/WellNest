import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { loadEnv } from '../config/env';

async function runMigrations() {
  const env = loadEnv();
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const db = drizzle(pool);

  const drizzleFolder = resolve(__dirname, '../../drizzle');
  console.log(`Running Drizzle schema migrations from ${drizzleFolder}...`);
  await migrate(db, { migrationsFolder: drizzleFolder });

  const safetyTriggersSql = readFileSync(
    resolve(drizzleFolder, 'sql/clinical_safety_triggers.sql'),
    'utf8',
  );
  console.log('Applying clinical safety immutability triggers & RLS policies...');
  await pool.query(safetyTriggersSql);

  await pool.end();
  console.log('Wellnest database migrations & clinical safety triggers applied successfully.');
}

void runMigrations().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
