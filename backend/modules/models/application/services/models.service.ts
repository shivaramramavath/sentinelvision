import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import {
  type IMlClient,
  ML_CLIENT,
} from '../../../../libs/infrastructure/ml/ml-client.interface.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import {
  MODEL_EVENTS,
  ModelActivatedEvent,
  ModelRolledBackEvent,
} from '../../domain/events/model.events.js';
import type { IModelVersionRepository } from '../../domain/interfaces/model-version-repository.interface.js';
import { ModelsListCacheService } from '../../infrastructure/cache/models-list-cache.service.js';
import {
  MODEL_VERSION_REPOSITORY,
  MODELS_CHANGED_CHANNEL,
} from '../../models.tokens.js';
import type { ModelVersionDto } from '../dto/model-version.dto.js';
import { ModelVersionMapper } from '../mappers/model-version.mapper.js';

@Injectable()
export class ModelsService {
  private readonly logger = new Logger(ModelsService.name);

  constructor(
    @Inject(MODEL_VERSION_REPOSITORY)
    private readonly repo: IModelVersionRepository,
    private readonly mapper: ModelVersionMapper,
    private readonly listCache: ModelsListCacheService,
    @Inject(ML_CLIENT) private readonly mlClient: IMlClient,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(AUDIT_WRITER) private readonly auditWriter: IAuditWriter,
    private readonly events: EventEmitter2,
  ) {}

  async list(name?: string): Promise<ModelVersionDto[]> {
    return this.listCache.getOrLoad({ name: name ?? 'all' }, async () => {
      const items = await this.repo.listAll(name);
      return items.map((e) => this.mapper.toDto(e));
    });
  }

  async activate(
    name: string,
    version: string,
    actorId: string,
  ): Promise<{ model: ModelVersionDto; vectorRebuildRequired: boolean }> {
    const target = await this.repo.findByNameAndVersion(name, version);
    if (!target) {
      throw new AppException(
        'MODEL_VERSION_NOT_FOUND',
        `Model version ${name}@${version} not found.`,
        HttpStatus.NOT_FOUND,
      );
    }

    const previous = await this.repo.findActiveByName(name);
    const vectorRebuildRequired = Boolean(
      previous?.embeddingVersion &&
      target.embeddingVersion &&
      previous.embeddingVersion !== target.embeddingVersion,
    );

    await this.repo.retireActiveForName(name);
    const activated = await this.repo.markActive(
      name,
      version,
      actorId,
      new Date(),
    );

    await this.listCache.invalidateAll();
    await this.notifyMlReload(name, version);
    await this.auditWriter.record({
      type: AuditEventType.ModelActivated,
      actorId,
      subjectType: 'model_version',
      subjectId: `${name}@${version}`,
      payload: {
        name,
        version,
        previousVersion: previous?.version ?? null,
        datasetSha256: activated.datasetSha256,
        vectorRebuildRequired,
      },
    });
    this.events.emit(
      MODEL_EVENTS.Activated,
      new ModelActivatedEvent(name, version, actorId),
    );

    return { model: this.mapper.toDto(activated), vectorRebuildRequired };
  }

  async rollback(name: string, actorId: string): Promise<ModelVersionDto> {
    const previousRetired = await this.repo.findLatestRetiredByName(name);
    if (!previousRetired) {
      throw new AppException(
        'MODEL_ROLLBACK_UNAVAILABLE',
        `No retired version available to roll back '${name}'.`,
        HttpStatus.CONFLICT,
      );
    }

    const currentActive = await this.repo.findActiveByName(name);
    await this.repo.retireActiveForName(name);
    const restored = await this.repo.markActive(
      name,
      previousRetired.version,
      actorId,
      new Date(),
    );

    await this.listCache.invalidateAll();
    await this.notifyMlReload(name, restored.version);
    await this.auditWriter.record({
      type: AuditEventType.ModelRolledBack,
      actorId,
      subjectType: 'model_version',
      subjectId: `${name}@${restored.version}`,
      payload: {
        name,
        restoredVersion: restored.version,
        retiredVersion: currentActive?.version ?? null,
      },
    });
    this.events.emit(
      MODEL_EVENTS.RolledBack,
      new ModelRolledBackEvent(name, restored.version, actorId),
    );

    return this.mapper.toDto(restored);
  }

  private async notifyMlReload(name: string, version: string): Promise<void> {
    await this.redis.publish(
      MODELS_CHANGED_CHANNEL,
      JSON.stringify({ name, version, ts: Date.now() }),
    );
    try {
      await this.mlClient.reloadModels();
    } catch (err) {
      this.logger.warn(
        `ML reload call failed for ${name}@${version}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
