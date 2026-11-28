import { type INestApplication, VersioningType } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AllExceptionsFilter } from '../../../../libs/common/filters/all-exceptions.filter.js';
import { ResponseInterceptor } from '../../../../libs/common/interceptors/response.interceptor.js';
import { PrometheusMetricsRegistry } from '../../../../libs/common/observability/metrics.js';
import { MetricsInterceptor } from '../../../../libs/common/observability/metrics.interceptor.js';

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  const metrics = app.get(PrometheusMetricsRegistry);
  app.useGlobalInterceptors(
    new MetricsInterceptor(metrics),
    new ResponseInterceptor(app.get(Reflector)),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
}
