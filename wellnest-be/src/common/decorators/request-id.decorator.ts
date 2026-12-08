import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

export const RequestId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const req = ctx.switchToHttp().getRequest<{
      headers?: Record<string, string | string[] | undefined>;
      id?: string;
    }>();
    const headerVal = req.headers?.['x-request-id'];
    if (typeof headerVal === 'string' && headerVal.trim().length > 0) {
      return headerVal;
    }
    return req.id ?? 'req-unknown';
  },
);
