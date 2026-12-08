import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/policy.decorator';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get('live')
  @ApiOperation({ summary: 'Liveness probe' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['status', 'service', 'timestamp'],
      properties: {
        status: { type: 'string', enum: ['ok'] },
        service: { type: 'string' },
        timestamp: { type: 'string', format: 'date-time' },
      },
    },
  })
  live() {
    return {
      status: 'ok' as const,
      service: 'wellnest-be',
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe checking PostgreSQL and Redis connectivity' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['status', 'checks', 'timestamp'],
      properties: {
        status: { type: 'string', enum: ['ready', 'degraded'] },
        checks: {
          type: 'object',
          required: ['database', 'redis'],
          properties: {
            database: { type: 'string', enum: ['up', 'down'] },
            redis: { type: 'string', enum: ['up', 'down'] },
          },
        },
        timestamp: { type: 'string', format: 'date-time' },
      },
    },
  })
  async ready() {
    return this.healthService.checkReadiness();
  }
}
