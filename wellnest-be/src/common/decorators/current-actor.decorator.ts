import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedActor } from '../guards/policy.guard';

export const CurrentActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedActor => {
    const req = ctx.switchToHttp().getRequest<{ actor?: AuthenticatedActor }>();
    if (!req.actor) {
      throw new Error('CurrentActor accessed on unauthenticated route.');
    }
    return req.actor;
  },
);
