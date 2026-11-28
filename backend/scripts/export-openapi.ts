import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ApiModule } from '../apps/api/src/api.module.js';
import { configureApp } from '../apps/api/src/bootstrap/app.bootstrap.js';

function applyExportEnvDefaults(): void {
  const defaults: Record<string, string> = {
    NODE_ENV: 'test',
    PORT: '4000',
    CORS_ORIGINS: 'http://localhost:3000',
    SITE_TIMEZONE: 'UTC',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/sentinel_openapi',
    REDIS_URL: 'redis://127.0.0.1:6379',
    KAFKA_BROKERS: 'localhost:9094',
    PINECONE_API_KEY: 'openapi-export-placeholder',
    PINECONE_INDEX_FACE: 'sv-face-placeholder',
    PINECONE_INDEX_REID: 'sv-reid-placeholder',
    ACTIVE_VECTOR_INDEX: 'v1',
    EMBEDDING_DIM: '512',
    CLOUDINARY_CLOUD_NAME: 'openapi-placeholder',
    CLOUDINARY_API_KEY: 'openapi-placeholder',
    CLOUDINARY_API_SECRET: 'openapi-placeholder',
  };
  for (const [k, v] of Object.entries(defaults)) {
    if (!process.env[k]) {
      process.env[k] = v;
    }
  }
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = sortKeysDeep((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

async function exportOpenApi(): Promise<void> {
  applyExportEnvDefaults();
  const app = await NestFactory.create(ApiModule, { logger: false });
  configureApp(app);

  const docConfig = new DocumentBuilder()
    .setTitle('SentinelVision API')
    .setDescription('SentinelVision REST API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, docConfig);
  const sorted = sortKeysDeep(document);

  const outputPath = resolve(process.cwd(), '../contracts/openapi.json');
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8');

  await app.close();
  console.log(`Exported OpenAPI document to ${outputPath}`);
}

void exportOpenApi();
