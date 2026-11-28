import { CacheKeys, hashFilter } from '../constants/cache-keys.js';
import type { ICache } from '../interfaces/cache-service.interface.js';
import { BaseCacheService } from './base-cache.service.js';

export abstract class BaseListCacheService<
  T,
  F = Record<string, unknown>,
> extends BaseCacheService {
  protected constructor(cache: ICache) {
    super(cache);
  }

  private async getVersion(): Promise<number> {
    const ver = await this.cache.get<number>(CacheKeys.listVer(this.namespace));
    return typeof ver === 'number' ? ver : 1;
  }

  async getOrLoad(filter: F, loader: () => Promise<T>): Promise<T> {
    const ver = await this.getVersion();
    const key = CacheKeys.listPage(this.namespace, ver, hashFilter(filter));
    return this.cache.remember<T>(key, this.ttlSec, loader);
  }

  async invalidateAll(): Promise<number> {
    return this.cache.incr(CacheKeys.listVer(this.namespace), 1);
  }
}
