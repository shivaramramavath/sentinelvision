import type { ICache } from '../interfaces/cache-service.interface.js';

export abstract class BaseCacheService {
  protected abstract readonly namespace: string;
  protected abstract readonly ttlSec: number;

  protected constructor(protected readonly cache: ICache) {}
}
