import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RedisService } from '../../redis/redis.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  async checkReadiness() {
    const [dbUp, redisUp] = await Promise.all([this.db.ping(), this.redis.ping()]);
    return {
      status: dbUp && redisUp ? ('ready' as const) : ('degraded' as const),
      checks: {
        database: dbUp ? ('up' as const) : ('down' as const),
        redis: redisUp ? ('up' as const) : ('down' as const),
      },
      timestamp: new Date().toISOString(),
    };
  }
}
