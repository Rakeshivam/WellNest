import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { Observable, of, tap } from 'rxjs';
import { DatabaseService } from '../../database/database.service';
import { idempotencyRecords } from '../../database/schema';
import { RedisService } from '../../redis/redis.service';

const IDEMPOTENCY_TTL_SECONDS = 24 * 60 * 60;

interface CachedIdempotencyEntry {
  requestHash: string;
  statusCode: number;
  body: unknown;
}

/**
 * Enforces safe idempotent retries using `Idempotency-Key` backed by Redis
 * with deterministic PostgreSQL fallback. Prevents duplicate acknowledgements,
 * task completions, or plan publications.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly redis: RedisService,
    private readonly database: DatabaseService,
  ) {}

  private async readCachedEntry(scopeKey: string): Promise<CachedIdempotencyEntry | null> {
    const cacheKey = `wellnest:idemp:${scopeKey}`;
    try {
      const existingRaw = await this.redis.client.get(cacheKey);
      if (existingRaw) return JSON.parse(existingRaw) as CachedIdempotencyEntry;
    } catch {
      // Fallback to PostgreSQL idempotency_records when Redis is degraded.
    }

    const [row] = await this.database.db
      .select()
      .from(idempotencyRecords)
      .where(eq(idempotencyRecords.scopeKey, scopeKey))
      .limit(1);

    if (!row || row.expiresAt.getTime() <= Date.now()) return null;
    return {
      requestHash: row.requestHash,
      statusCode: row.responseStatus,
      body: row.responseBody,
    };
  }

  private async writeCachedEntry(scopeKey: string, entry: CachedIdempotencyEntry): Promise<void> {
    const cacheKey = `wellnest:idemp:${scopeKey}`;
    await this.redis.client
      .set(cacheKey, JSON.stringify(entry), 'EX', IDEMPOTENCY_TTL_SECONDS)
      .catch(() => undefined);

    const payloadRecord =
      entry.body && typeof entry.body === 'object'
        ? (entry.body as Record<string, unknown>)
        : { value: entry.body };

    await this.database.db
      .insert(idempotencyRecords)
      .values({
        scopeKey,
        requestHash: entry.requestHash,
        responseStatus: entry.statusCode,
        responseBody: payloadRecord,
        expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_SECONDS * 1000),
      })
      .onConflictDoNothing()
      .catch(() => undefined);
  }

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const reply = context.switchToHttp().getResponse<FastifyReply>();
    const rawKey = req.headers['idempotency-key'];

    if (!rawKey || typeof rawKey !== 'string' || rawKey.trim().length < 8) {
      throw new BadRequestException('A valid Idempotency-Key header (>= 8 chars) is required.');
    }

    const scopeKey = `${req.method}:${req.url}:${rawKey.trim()}`;
    const requestHash = createHash('sha256')
      .update(`${req.method}:${req.url}:${JSON.stringify(req.body ?? {})}`)
      .digest('hex');

    const existing = await this.readCachedEntry(scopeKey);
    if (existing) {
      if (existing.requestHash !== requestHash) {
        throw new ConflictException(
          'Idempotency-Key was already used with a different request payload.',
        );
      }
      reply.status(existing.statusCode);
      return of(existing.body);
    }

    return next.handle().pipe(
      tap((body) => {
        const entry: CachedIdempotencyEntry = {
          requestHash,
          statusCode: reply.statusCode || 200,
          body,
        };
        void this.writeCachedEntry(scopeKey, entry);
      }),
    );
  }
}
