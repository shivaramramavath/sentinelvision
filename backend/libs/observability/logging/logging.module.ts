import crypto from 'node:crypto';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import type { DestinationStream } from 'pino';
import { RequestContext } from '../../common/context/request-context.js';
import { APP_CONFIG } from '../../configuration/configuration.module.js';
import type { AppConfig } from '../../configuration/env.schema.js';

export function createPinoHttpOptions(
  config: AppConfig,
  stream?: DestinationStream,
) {
  return {
    level: config.NODE_ENV === 'production' ? 'info' : 'debug',
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.body.password',
        'req.body.token',
        'req.body.refreshToken',
        '*.password',
        '*.token',
        '*.refreshToken',
      ],
      censor: '[REDACTED]',
    },
    genReqId: () => RequestContext.getRequestId() ?? crypto.randomUUID(),
    customProps: () => ({
      requestId: RequestContext.getRequestId(),
    }),
    ...(stream ? { stream } : {}),
  };
}

@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        pinoHttp: createPinoHttpOptions(config),
      }),
    }),
  ],
  exports: [LoggerModule],
})
export class LoggingModule {}
