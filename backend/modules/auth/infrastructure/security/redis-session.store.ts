import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import type {
  ISessionStore,
  RefreshLookupResult,
  SessionRecord,
} from '../../domain/interfaces/session-store.interface.js';

@Injectable()
export class RedisSessionStore implements ISessionStore {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private sessionKey(userId: string, sid: string): string {
    return `session:${userId}:${sid}`;
  }

  private userSessionsKey(userId: string): string {
    return `sessions:${userId}`;
  }

  private refreshIndexKey(refreshHash: string): string {
    return `rt:${refreshHash}`;
  }

  private prevRefreshIndexKey(refreshHash: string): string {
    return `rt_prev:${refreshHash}`;
  }

  async create(record: SessionRecord): Promise<void> {
    const ttl = this.config.REFRESH_TTL_SEC;
    const key = this.sessionKey(record.userId, record.sid);
    const rtKey = this.refreshIndexKey(record.refreshHash);
    const setKey = this.userSessionsKey(record.userId);

    const pipeline = this.redis.multi();
    pipeline.set(key, JSON.stringify(record), 'EX', ttl);
    pipeline.set(
      rtKey,
      JSON.stringify({ userId: record.userId, sid: record.sid }),
      'EX',
      ttl,
    );
    pipeline.sadd(setKey, record.sid);
    pipeline.expire(setKey, ttl);
    await pipeline.exec();
  }

  async get(userId: string, sid: string): Promise<SessionRecord | null> {
    const raw = await this.redis.get(this.sessionKey(userId, sid));
    if (!raw) return null;
    return JSON.parse(raw) as SessionRecord;
  }

  async findByRefreshHash(refreshHash: string): Promise<SessionRecord | null> {
    const idxRaw = await this.redis.get(this.refreshIndexKey(refreshHash));
    if (!idxRaw) return null;
    const { userId, sid } = JSON.parse(idxRaw) as {
      userId: string;
      sid: string;
    };
    return this.get(userId, sid);
  }

  async findByRefreshHashOrPrev(
    refreshHash: string,
  ): Promise<RefreshLookupResult | null> {
    const current = await this.findByRefreshHash(refreshHash);
    if (current) {
      return { session: current, isReuse: false };
    }

    const prevRaw = await this.redis.get(this.prevRefreshIndexKey(refreshHash));
    if (!prevRaw) return null;
    const { userId, sid } = JSON.parse(prevRaw) as {
      userId: string;
      sid: string;
    };
    const session = await this.get(userId, sid);
    if (!session) return null;
    return { session, isReuse: true };
  }

  async rotate(
    userId: string,
    sid: string,
    newHash: string,
  ): Promise<SessionRecord | null> {
    const existing = await this.get(userId, sid);
    if (!existing) return null;

    const ttl = this.config.REFRESH_TTL_SEC;
    const updated: SessionRecord = {
      ...existing,
      prevRefreshHash: existing.refreshHash,
      refreshHash: newHash,
      lastUsedAt: Date.now(),
    };

    const pipeline = this.redis.multi();
    pipeline.set(
      this.sessionKey(userId, sid),
      JSON.stringify(updated),
      'EX',
      ttl,
    );
    pipeline.del(this.refreshIndexKey(existing.refreshHash));
    pipeline.set(
      this.prevRefreshIndexKey(existing.refreshHash),
      JSON.stringify({ userId, sid }),
      'EX',
      ttl,
    );
    pipeline.set(
      this.refreshIndexKey(newHash),
      JSON.stringify({ userId, sid }),
      'EX',
      ttl,
    );
    if (existing.prevRefreshHash) {
      pipeline.del(this.prevRefreshIndexKey(existing.prevRefreshHash));
    }
    await pipeline.exec();

    return updated;
  }

  async delete(userId: string, sid: string): Promise<void> {
    const existing = await this.get(userId, sid);
    const pipeline = this.redis.multi();
    pipeline.del(this.sessionKey(userId, sid));
    pipeline.srem(this.userSessionsKey(userId), sid);
    if (existing) {
      pipeline.del(this.refreshIndexKey(existing.refreshHash));
      if (existing.prevRefreshHash) {
        pipeline.del(this.prevRefreshIndexKey(existing.prevRefreshHash));
      }
    }
    await pipeline.exec();
  }

  async revokeAll(userId: string, exceptSid?: string): Promise<number> {
    const sessions = await this.listByUser(userId);
    let revoked = 0;
    for (const s of sessions) {
      if (exceptSid && s.sid === exceptSid) {
        continue;
      }
      await this.delete(userId, s.sid);
      revoked++;
    }
    return revoked;
  }

  async listByUser(userId: string): Promise<SessionRecord[]> {
    const sids = await this.redis.smembers(this.userSessionsKey(userId));
    if (sids.length === 0) return [];

    const records: SessionRecord[] = [];
    for (const sid of sids) {
      const rec = await this.get(userId, sid);
      if (rec) {
        records.push(rec);
      } else {
        await this.redis.srem(this.userSessionsKey(userId), sid);
      }
    }
    return records;
  }
}
