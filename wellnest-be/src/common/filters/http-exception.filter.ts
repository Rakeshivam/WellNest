import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { getLogger } from '../logger/pino-logger';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = getLogger();

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    const requestId =
      (request.headers['x-request-id'] as string | undefined) ?? request.id ?? 'unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred.';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const response = exception.getResponse();
      if (typeof response === 'string') {
        message = response;
      } else if (typeof response === 'object' && response !== null) {
        const body = response as Record<string, unknown>;
        message = typeof body.message === 'string' ? body.message : message;
        code = typeof body.error === 'string' ? body.error.toUpperCase().replace(/\s+/g, '_') : code;
      }
    }

    if (status >= 500) {
      this.logger.error({
        requestId,
        method: request.method,
        url: request.url.split('?')[0],
        status,
        errName: exception instanceof Error ? exception.name : 'UnknownError',
      });
    }

    void reply.status(status).send({
      code,
      message,
      requestId,
      timestamp: new Date().toISOString(),
    });
  }
}
