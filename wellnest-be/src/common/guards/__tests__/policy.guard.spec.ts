import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { IS_PUBLIC_KEY, POLICY_REQUIREMENT_KEY } from '../../decorators/policy.decorator';
import { PolicyGuard, type AuthenticatedActor } from '../policy.guard';

function mockContext(metadata: Record<string, unknown>, actor?: AuthenticatedActor): ExecutionContext {
  const handler = () => {};
  class TestController {}
  for (const [key, val] of Object.entries(metadata)) {
    Reflect.defineMetadata(key, val, handler);
  }
  return {
    getHandler: () => handler,
    getClass: () => TestController,
    switchToHttp: () => ({
      getRequest: () => ({ actor }),
    }),
  } as unknown as ExecutionContext;
}

describe('PolicyGuard', () => {
  const guard = new PolicyGuard(new Reflector());

  it('denies unannotated routes by default', () => {
    expect(() => guard.canActivate(mockContext({}))).toThrow(ForbiddenException);
  });

  it('allows explicitly @Public routes', () => {
    expect(guard.canActivate(mockContext({ [IS_PUBLIC_KEY]: true }))).toBe(true);
  });

  it('requires authentication and staff MFA + role match', () => {
    const policy = {
      [POLICY_REQUIREMENT_KEY]: {
        allowedActorKinds: ['STAFF'],
        allowedStaffRoles: ['CLINICIAN', 'PHARMACIST'],
      },
    };

    expect(() => guard.canActivate(mockContext(policy))).toThrow(UnauthorizedException);
    expect(() =>
      guard.canActivate(
        mockContext(policy, { id: 'u1', kind: 'STAFF', staffRole: 'CLINICIAN', mfaVerified: false }),
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      guard.canActivate(
        mockContext(policy, { id: 'u1', kind: 'STAFF', staffRole: 'COORDINATOR', mfaVerified: true }),
      ),
    ).toThrow(ForbiddenException);
    expect(
      guard.canActivate(
        mockContext(policy, { id: 'u1', kind: 'STAFF', staffRole: 'CLINICIAN', mfaVerified: true }),
      ),
    ).toBe(true);
  });
});
