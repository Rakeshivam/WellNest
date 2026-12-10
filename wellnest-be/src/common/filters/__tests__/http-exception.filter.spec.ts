import { BadRequestException, HttpException, HttpStatus, type ArgumentsHost } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { GlobalExceptionFilter } from '../http-exception.filter';

function createMockHost() {
  const send = vi.fn();
  const status = vi.fn().mockReturnValue({ send });
  const reply = { status };
  const request = {
    headers: { 'x-request-id': 'req-test-1' },
    id: 'req-1',
    method: 'POST',
    url: '/v1/auth/otp/request',
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => reply,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;
  return { host, status, send };
}

describe('GlobalExceptionFilter', () => {
  it('maps Zod-style 400 responses to VALIDATION_ERROR with field details instead of INTERNAL_ERROR', () => {
    const filter = new GlobalExceptionFilter();
    const { host, status, send } = createMockHost();
    const exc = new BadRequestException({
      statusCode: 400,
      message: 'Validation failed',
      errors: [{ path: ['identifier'], message: 'Enter a valid 10-digit mobile number' }],
    });

    filter.catch(exc, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'VALIDATION_ERROR',
        message: 'identifier: Enter a valid 10-digit mobile number',
        requestId: 'req-test-1',
      }),
    );
  });

  it('maps string 429 rate-limit exceptions to TOO_MANY_REQUESTS', () => {
    const filter = new GlobalExceptionFilter();
    const { host, status, send } = createMockHost();
    filter.catch(new HttpException('Too many OTP requests.', HttpStatus.TOO_MANY_REQUESTS), host);

    expect(status).toHaveBeenCalledWith(429);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many OTP requests.',
      }),
    );
  });
});
