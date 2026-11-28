export interface SessionRecord {
  userId: string;
  sid: string;
  family: string;
  refreshHash: string;
  prevRefreshHash?: string;
  ip: string;
  userAgent: string;
  createdAt: number;
  lastUsedAt: number;
  aud: 'web' | 'mobile';
}

export interface ISessionStore {
  create(record: SessionRecord): Promise<void>;
  get(userId: string, sid: string): Promise<SessionRecord | null>;
  findByRefreshHash(refreshHash: string): Promise<SessionRecord | null>;
  rotate(
    userId: string,
    sid: string,
    newHash: string,
  ): Promise<SessionRecord | null>;
  delete(userId: string, sid: string): Promise<void>;
  listByUser(userId: string): Promise<SessionRecord[]>;
}
