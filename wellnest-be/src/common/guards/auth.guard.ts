import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { loadEnv } from '../../config/env';
import { RedisService } from '../../redis/redis.service';
import { IS_PUBLIC_KEY } from '../decorators/policy.decorator';
import { verifyAccessJwt } from '../security/crypto.util';
import type { AuthenticatedActor } from './policy.guard';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      actor?: AuthenticatedActor;
    }>();

    const authHeader = req.headers.authorization;
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer token.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const env = loadEnv();
    const payload = verifyAccessJwt(token, env.JWT_ACCESS_SECRET);
    if (!payload) {
      throw new UnauthorizedException('Invalid or expired access token.');
    }

    const revoked = await this.redis.client
      .get(`wellnest:revoked_sid:${payload.sid}`)
      .catch(() => null);
    if (revoked) {
      throw new UnauthorizedException('Session has been revoked.');
    }

    req.actor = {
      id: payload.sub,
      sessionId: payload.sid,
      kind: payload.kind,
      facilityId: payload.facilityId,
      staffRole: payload.staffRole,
      mfaVerified: payload.mfaVerified,
    };

    return true;
  }
}
