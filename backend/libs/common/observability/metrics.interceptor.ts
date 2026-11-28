import {
  Injectable,
  Logger,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { tap, type Observable } from 'rxjs';
import { PrometheusMetricsRegistry } from './metrics.js';

const SLOW_REQUEST_MS = 300;

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  private readonly logger = new Logger(MetricsInterceptor.name);

  constructor(private readonly registry: PrometheusMetricsRegistry) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const startNs = process.hrtime.bigint();
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    return next.handle().pipe(
      tap({
        finalize: () => {
          const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
          const route =
            (req.route as { path?: string } | undefined)?.path ?? req.path;
          this.registry.observeHttpRequest(
            route,
            req.method,
            res.statusCode,
            durationMs / 1000,
          );
          if (durationMs > SLOW_REQUEST_MS) {
            this.logger.warn(
              `Slow request: ${req.method} ${route} took ${durationMs.toFixed(1)} ms`,
            );
          }
        },
      }),
    );
  }
}
