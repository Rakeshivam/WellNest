import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { Observable, of, tap } from 'rxjs';
import { RedisService } from '../../redis/redis.service';

const IDEMPOTENCY_TTL_SECONDS = 24 * 60 * 60;

interface CachedIdempotencyEntry {
  requestHash: string;
  statusCode: number;
  body: unknown;
}

/**
 * Enforces safe idempotent retries using `Idempotency-Key` backed by Redis.
 * Prevents duplicate acknowledgements, task completions, or plan publications.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly redis: RedisService) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const reply = context.switchToHttp().getResponse<FastifyReply>();
    const rawKey = req.headers['idempotency-key'];

    if (!rawKey || typeof rawKey !== 'string' || rawKey.trim().length < 8) {
      throw new BadRequestException('A valid Idempotency-Key header (>= 8 chars) is required.');
    }

    const requestHash = createHash('sha256')
      .update(`${req.method}:${req.url}:${JSON.stringify(req.body ?? {})}`)
      .digest('hex');

    const cacheKey = `wellnest:idemp:${rawKey.trim()}`;
    const existingRaw = await this.redis.client.get(cacheKey);
    if (existingRaw) {
      const parsed = JSON.parse(existingRaw) as CachedIdempotencyEntry;
      if (parsed.requestHash !== requestHash) {
        throw new ConflictException(
          'Idempotency-Key was already used with a different request payload.',
        );
      }
      reply.status(parsed.statusCode);
      return of(parsed.body);
    }

    return next.handle().pipe(
      tap((body) => {
        const entry: CachedIdempotencyEntry = {
          requestHash,
          statusCode: reply.statusCode || 200,
          body,
        };
        void this.redis.client.set(cacheKey, JSON.stringify(entry), 'EX', IDEMPOTENCY_TTL_SECONDS);
      }),
    );
  }
}
