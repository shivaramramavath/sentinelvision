import { Controller, Get } from '@nestjs/common';
import type { HealthResponse } from '../../../../libs/observability/health/health.types.js';

@Controller('health')
export class HealthController {
  @Get()
  getHealth(): HealthResponse {
    return {
      status: 'ok',
      service: 'api',
      time: new Date().toISOString(),
    };
  }
}
