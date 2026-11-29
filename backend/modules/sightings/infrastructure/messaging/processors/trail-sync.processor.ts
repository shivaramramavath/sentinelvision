import {
  Inject,
  Injectable,
  Optional,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConnectionOptions, Job } from 'bullmq';
import { APP_CONFIG } from '../../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../../libs/configuration/env.schema.js';
import { BaseProcessor } from '../../../../../libs/infrastructure/messaging/processors/base.processor.js';
import { QUEUE_NAMES } from '../../../../../libs/infrastructure/messaging/queue/queue-names.js';
import {
  type IMlClient,
  ML_CLIENT,
} from '../../../../../libs/infrastructure/ml/ml-client.interface.js';
import { createRedisOptions } from '../../../../../libs/infrastructure/redis/redis.config.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../../../../libs/infrastructure/storage/media-storage.interface.js';
import type { ISightingImageService } from '../../../application/use-cases/merge-into-sighting.use-case.js';
import { SightingImageKind } from '../../../domain/enums/sighting.enums.js';
import type { ISightingImageRepository } from '../../../domain/interfaces/sighting-image-repository.interface.js';
import {
  SIGHTING_IMAGE_REPOSITORY,
  SIGHTING_IMAGE_SERVICE,
} from '../../../sightings.tokens.js';
import type { TrailSyncJob } from '../contracts/trail-sync.job.js';

@Injectable()
export class TrailSyncProcessor
  extends BaseProcessor<TrailSyncJob>
  implements OnModuleInit
{
  constructor(
    @Inject(ML_CLIENT) private readonly mlClient: IMlClient,
    @Inject(SIGHTING_IMAGE_REPOSITORY)
    private readonly imageRepo: ISightingImageRepository,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    @Optional()
    @Inject(SIGHTING_IMAGE_SERVICE)
    private readonly imageService?: ISightingImageService,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    if (!this.config || this.config.NODE_ENV === 'test') return;
    const connection = createRedisOptions(
      this.config,
    ) as unknown as ConnectionOptions;
    this.startWorker(QUEUE_NAMES.trailSync, connection, { concurrency: 2 });
  }

  protected async handle(job: Job<TrailSyncJob>): Promise<void> {
    const data = job.data;
    if (data.action === 'delete') {
      await this.mlClient.trailDelete({
        sightingId: data.sightingId,
        caseId: data.caseId,
      });
      if (data.sightingId && this.imageService) {
        await this.imageService.deleteImagesForSighting(data.sightingId);
      }
      return;
    }

    if (!data.sightingId) return;
    const images = await this.imageRepo.findBySightingId(data.sightingId);
    const faceImg = images.find((i) => i.kind === SightingImageKind.Face);
    const bodyImg = images.find((i) => i.kind === SightingImageKind.Body);

    const payloadImages: { face?: string; reid?: string } = {};
    if (faceImg) {
      payloadImages.face = this.storage.signedUrl(faceImg.publicId, 300);
    }
    if (bodyImg) {
      payloadImages.reid = this.storage.signedUrl(bodyImg.publicId, 300);
    }
    if (!payloadImages.face && !payloadImages.reid) return;

    await this.mlClient.trailUpsert({
      sightingId: data.sightingId,
      caseId: data.caseId,
      cameraId: data.cameraId ?? '',
      ts: data.ts ?? Date.now(),
      images: payloadImages,
    });
  }
}
