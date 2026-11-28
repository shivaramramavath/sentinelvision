import {
  Controller,
  ForbiddenException,
  Get,
  Req,
  Res,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RawResponse } from '../../common/decorators/raw-response.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { PrometheusMetricsRegistry } from '../../common/observability/metrics.js';

function isInternalIp(ip: string | undefined): boolean {
  if (!ip) return true;
  const normalized = ip.replace(/^::ffff:/, '');
  if (normalized === '127.0.0.1' || normalized === '::1') return true;
  if (normalized.startsWith('10.') || normalized.startsWith('192.168.'))
    return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(normalized)) return true;
  return false;
}

@Public()
@Controller({ path: 'metrics', version: VERSION_NEUTRAL })
export class MetricsController {
  constructor(private readonly registry: PrometheusMetricsRegistry) {}

  @Get()
  @RawResponse()
  async getMetrics(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    if (!isInternalIp(req.ip)) {
      throw new ForbiddenException('Metrics endpoint is internal only');
    }
    res.setHeader('Content-Type', this.registry.contentType());
    return this.registry.render();
  }
}
