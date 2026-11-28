import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { VectorModule } from '../../infrastructure/external/vector/vector.module.js';
import { KafkaAdminService } from '../../infrastructure/messaging/kafka/kafka-admin.service.js';
import { StorageModule } from '../../infrastructure/storage/storage.module.js';
import { PrometheusMetricsRegistry } from '../../common/observability/metrics.js';
import { MetricsController } from '../metrics/metrics.controller.js';
import { HealthController } from './health.controller.js';
import { CloudinaryHealthProbe } from './probes/cloudinary.probe.js';
import { HEALTH_PROBES } from './probes/health-probe.interface.js';
import { KafkaHealthProbe } from './probes/kafka.probe.js';
import { MongoHealthProbe } from './probes/mongo.probe.js';
import { PineconeHealthProbe } from './probes/pinecone.probe.js';
import { RedisHealthProbe } from './probes/redis.probe.js';

@Module({
  imports: [TerminusModule, VectorModule, StorageModule],
  controllers: [HealthController, MetricsController],
  providers: [
    PrometheusMetricsRegistry,
    KafkaAdminService,
    MongoHealthProbe,
    RedisHealthProbe,
    KafkaHealthProbe,
    PineconeHealthProbe,
    CloudinaryHealthProbe,
    {
      provide: HEALTH_PROBES,
      useFactory: (
        mongo: MongoHealthProbe,
        redis: RedisHealthProbe,
        kafka: KafkaHealthProbe,
        pinecone: PineconeHealthProbe,
        cloudinary: CloudinaryHealthProbe,
      ) => [mongo, redis, kafka, pinecone, cloudinary],
      inject: [
        MongoHealthProbe,
        RedisHealthProbe,
        KafkaHealthProbe,
        PineconeHealthProbe,
        CloudinaryHealthProbe,
      ],
    },
  ],
  exports: [KafkaAdminService],
})
export class ObservabilityHealthModule {}
