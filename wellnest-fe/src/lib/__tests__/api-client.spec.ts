import { describe, expect, it } from 'vitest';
import { createWellnestClient, WellnestApiError } from '@wellnest/contracts';

describe('Wellnest web API client', () => {
  it('constructs typed client and preserves structured error metadata', () => {
    const client = createWellnestClient({ baseUrl: 'http://localhost:4000/' });
    expect(client).toBeDefined();

    const err = new WellnestApiError({
      status: 403,
      code: 'POLICY_DENIED',
      message: 'Staff MFA required',
      requestId: 'req-abc',
    });
    expect(err.status).toBe(403);
    expect(err.code).toBe('POLICY_DENIED');
    expect(err.requestId).toBe('req-abc');
  });
});
