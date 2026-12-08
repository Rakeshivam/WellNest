import { SetMetadata } from '@nestjs/common';
import type { ActorKind, StaffRole } from '@wellnest/validation';

export const IS_PUBLIC_KEY = 'wellnest:is_public';
export const POLICY_REQUIREMENT_KEY = 'wellnest:policy_requirement';

export interface PolicyRequirement {
  readonly allowedActorKinds: readonly ActorKind[];
  readonly allowedStaffRoles?: readonly StaffRole[];
  readonly requireEpisodePolicyCheck?: boolean;
}

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const RequirePolicy = (policy: PolicyRequirement) =>
  SetMetadata(POLICY_REQUIREMENT_KEY, policy);
