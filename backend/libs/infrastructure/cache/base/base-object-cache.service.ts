import { CacheKeys } from '../constants/cache-keys.js';
import type { ICache } from '../interfaces/cache-service.interface.js';
import { BaseCacheService } from './base-cache.service.js';

export abstract class BaseObjectCacheService<T> extends BaseCacheService {
  protected constructor(cache: ICache) {
    super(cache);
  }

  protected serialize(value: T): unknown {
    return value;
  }

  protected deserialize(raw: unknown): T {
    return raw as T;
  }

  async get(id: string): Promise<T | null> {
    const raw = await this.cache.get<unknown>(
      CacheKeys.object(this.namespace, id),
    );
    return raw === null ? null : this.deserialize(raw);
  }

  async set(id: string, value: T): Promise<void> {
    await this.cache.set(
      CacheKeys.object(this.namespace, id),
      this.serialize(value),
      this.ttlSec,
    );
  }

  async getOrLoad(id: string, loader: () => Promise<T>): Promise<T> {
    const raw = await this.cache.remember<unknown>(
      CacheKeys.object(this.namespace, id),
      this.ttlSec,
      async () => this.serialize(await loader()),
    );
    return this.deserialize(raw);
  }

  async invalidate(id: string): Promise<void> {
    await this.cache.del(CacheKeys.object(this.namespace, id));
  }
}
