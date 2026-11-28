import { Controller, Get, Inject } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator.js';
import {
  HealthCheckService,
  type HealthIndicatorResult,
} from '@nestjs/terminus';
import { AppException } from '../../core/application/exceptions/base.exception.js';
import type { HealthResponse } from './health.types.js';
import {
  HEALTH_PROBES,
  type IHealthProbe,
  type ProbeName,
  type ProbeResult,
  type ReadinessReport,
} from './probes/health-probe.interface.js';

const READINESS_CACHE_TTL_MS = 2000;

@Public()
@Controller('health')
export class HealthController {
  private cachedAt = 0;
  private cachedReport: ReadinessReport | null = null;

  constructor(
    private readonly health: HealthCheckService,
    @Inject(HEALTH_PROBES) private readonly probes: IHealthProbe[],
  ) {}

  @Get()
  getLiveness(): HealthResponse {
    return {
      status: 'ok',
      service: 'api',
      time: new Date().toISOString(),
    };
  }

  @Get('ready')
  async getReadiness(): Promise<ReadinessReport> {
    const now = Date.now();
    if (this.cachedReport && now - this.cachedAt < READINESS_CACHE_TTL_MS) {
      if (this.cachedReport.status === 'degraded') {
        throw new AppException(
          'HEALTH_NOT_READY',
          'One or more dependencies are unhealthy',
          503,
          {
            checks: this.cachedReport.checks,
          },
        );
      }
      return this.cachedReport;
    }

    const checks = {} as Record<ProbeName, ProbeResult>;
    try {
      await this.health.check(
        this.probes.map((probe) => async (): Promise<HealthIndicatorResult> => {
          const result = await probe.check();
          checks[probe.name] = result;
          return {
            [probe.name]: {
              status: result.ok ? 'up' : 'down',
              latencyMs: result.latencyMs,
              ...(result.error ? { error: result.error } : {}),
            },
          };
        }),
      );
    } catch {
      // Terminus throws ServiceUnavailableException when any indicator is down;
      // we still cache the degraded report and throw AppException with details.checks.
    }

    const allOk = Object.values(checks).every((c) => c.ok);
    const report: ReadinessReport = {
      status: allOk ? 'ok' : 'degraded',
      checks,
    };

    this.cachedReport = report;
    this.cachedAt = Date.now();

    if (!allOk) {
      throw new AppException(
        'HEALTH_NOT_READY',
        'One or more dependencies are unhealthy',
        503,
        {
          checks,
        },
      );
    }

    return report;
  }
}
