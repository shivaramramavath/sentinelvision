import { Global, Module } from '@nestjs/common';
import { type AppConfig, loadEnv } from './env.schema.js';

export const APP_CONFIG = Symbol('APP_CONFIG');

@Global()
@Module({
  providers: [
    {
      provide: APP_CONFIG,
      useFactory: (): AppConfig => loadEnv(),
    },
  ],
  exports: [APP_CONFIG],
})
export class ConfigurationModule {}
