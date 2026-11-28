export const VECTOR_STORE = Symbol('VECTOR_STORE');

export type VectorMetadataValue = string | number | boolean | string[];

export interface VectorRecord {
  id: string;
  values: number[];
  metadata: Record<string, VectorMetadataValue>;
}

export interface VectorMatch {
  id: string;
  score: number;
  metadata: Record<string, VectorMetadataValue>;
}

export interface IVectorStore {
  ensureIndex(name: string, dim: number): Promise<void>;
  upsert(index: string, ns: string, records: VectorRecord[]): Promise<void>;
  query(
    index: string,
    ns: string,
    vector: number[],
    topK: number,
    filter?: Record<string, unknown>,
  ): Promise<VectorMatch[]>;
  fetch(index: string, ns: string, ids: string[]): Promise<VectorRecord[]>;
  deleteByIds(index: string, ns: string, ids: string[]): Promise<void>;
  deleteByFilter(
    index: string,
    ns: string,
    filter: Record<string, unknown>,
  ): Promise<void>;
}
