import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ActorKind, StaffRole } from '@wellnest/validation';
import {
  IS_PUBLIC_KEY,
  POLICY_REQUIREMENT_KEY,
  type PolicyRequirement,
} from '../decorators/policy.decorator';

export interface AuthenticatedActor {
  readonly id: string;
  readonly sessionId?: string;
  readonly kind: ActorKind;
  readonly facilityId?: string;
  readonly staffRole?: StaffRole;
  readonly mfaVerified?: boolean;
}

/**
 * Deny-by-default authorization guard: every route must declare either @Public()
 * or @RequirePolicy(...). Unannotated endpoints fail closed.
 */
@Injectable()
export class PolicyGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const requirement = this.reflector.getAllAndOverride<PolicyRequirement | undefined>(
      POLICY_REQUIREMENT_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requirement) {
      throw new ForbiddenException('Route is missing an explicit @RequirePolicy declaration.');
    }

    const req = context.switchToHttp().getRequest<{ actor?: AuthenticatedActor }>();
    const actor = req.actor;
    if (!actor) {
      throw new UnauthorizedException('Authentication required.');
    }

    if (!requirement.allowedActorKinds.includes(actor.kind)) {
      throw new ForbiddenException('Actor type is not permitted for this operation.');
    }

    if (actor.kind === 'STAFF') {
      if (!actor.mfaVerified) {
        throw new ForbiddenException('Staff MFA verification is mandatory.');
      }
      if (
        requirement.allowedStaffRoles &&
        (!actor.staffRole || !requirement.allowedStaffRoles.includes(actor.staffRole))
      ) {
        throw new ForbiddenException('Insufficient clinical/facility role privileges.');
      }
    }

    return true;
  }
}
