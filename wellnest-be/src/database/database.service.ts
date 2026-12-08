import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { Pool } from 'pg';
import { loadEnv } from '../config/env';
import * as schema from './schema';

export type WellnestDb = NodePgDatabase<typeof schema>;

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;
  readonly db: WellnestDb;

  constructor() {
    const env = loadEnv();
    this.pool = new Pool({
      connectionString: env.DATABASE_URL,
      max: 20,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
    this.db = drizzle(this.pool, { schema });
  }

  /**
   * Executes work inside a PostgreSQL transaction scoped to a facility & actor,
   * setting session-local variables enforced by PostgreSQL Row-Level Security.
   */
  async runInTenantTransaction<T>(
    context: { facilityId: string; actorId: string },
    fn: (tx: WellnestDb) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT set_config('app.current_facility_id', ${context.facilityId}, true), set_config('app.current_actor_id', ${context.actorId}, true)`,
      );
      return fn(tx as unknown as WellnestDb);
    });
  }

  /**
   * Executes work inside a PostgreSQL transaction scoped to a personal routine owner,
   * setting `app.current_actor_id` enforced by personal routine RLS policies.
   */
  async runInUserTransaction<T>(userId: string, fn: (tx: WellnestDb) => Promise<T>): Promise<T> {
    return this.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.current_actor_id', ${userId}, true)`);
      return fn(tx as unknown as WellnestDb);
    });
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
