import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';

export function configureSwagger(
  app: INestApplication,
  config: AppConfig,
): void {
  if (config.NODE_ENV === 'production') {
    return;
  }

  const docConfig = new DocumentBuilder()
    .setTitle('SentinelVision API')
    .setDescription('SentinelVision REST API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, docConfig);
  SwaggerModule.setup('api/docs', app, document);
}
