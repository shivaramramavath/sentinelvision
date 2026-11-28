export interface SessionRecord {
  userId: string;
  sid: string;
  family: string;
  refreshHash: string;
  prevRefreshHash?: string;
  deviceLabel: string;
  ip: string;
  userAgent: string;
  createdAt: number;
  lastUsedAt: number;
  evictedAt?: number;
  aud: 'web' | 'mobile';
}

export interface RefreshLookupResult {
  session: SessionRecord;
  isReuse: boolean;
}

export interface ISessionStore {
  create(record: SessionRecord): Promise<void>;
  get(userId: string, sid: string): Promise<SessionRecord | null>;
  findByRefreshHash(refreshHash: string): Promise<SessionRecord | null>;
  findByRefreshHashOrPrev(
    refreshHash: string,
  ): Promise<RefreshLookupResult | null>;
  rotate(
    userId: string,
    sid: string,
    newHash: string,
  ): Promise<SessionRecord | null>;
  delete(userId: string, sid: string): Promise<void>;
  revokeAll(userId: string, exceptSid?: string): Promise<number>;
  listByUser(userId: string): Promise<SessionRecord[]>;
}
