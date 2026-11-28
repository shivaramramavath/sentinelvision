import { expect, it } from 'vitest';
import type { IVectorStore } from '../../libs/infrastructure/external/vector/vector-store.interface.js';

function makeNormalizedVector(dim: number, hotIndex: number): number[] {
  const vec = new Array<number>(dim).fill(0);
  vec[hotIndex % dim] = 1;
  return vec;
}

export function runVectorStoreContractTests(
  getStore: () => IVectorStore,
  indexName: string,
  namespace: string,
  dim = 512,
): void {
  it('upserts, fetches, queries, and deletes vectors in isolated namespace', async () => {
    const store = getStore();
    const id1 = `contract-v1-${Date.now()}`;
    const id2 = `contract-v2-${Date.now()}`;

    await store.upsert(indexName, namespace, [
      {
        id: id1,
        values: makeNormalizedVector(dim, 0),
        metadata: { kind: 'face', tag: 'a' },
      },
      {
        id: id2,
        values: makeNormalizedVector(dim, 1),
        metadata: { kind: 'face', tag: 'b' },
      },
    ]);

    // Pinecone serverless can take a brief moment for eventual consistency
    let fetched = await store.fetch(indexName, namespace, [id1, id2]);
    for (let attempt = 0; attempt < 5 && fetched.length < 2; attempt++) {
      await new Promise((r) => setTimeout(r, 1500));
      fetched = await store.fetch(indexName, namespace, [id1, id2]);
    }
    expect(fetched.length).toBe(2);

    const matches = await store.query(
      indexName,
      namespace,
      makeNormalizedVector(dim, 0),
      2,
      {
        tag: { $eq: 'a' },
      },
    );
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0]?.id).toBe(id1);
    expect(matches[0]?.metadata.tag).toBe('a');

    await store.deleteByIds(indexName, namespace, [id1, id2]);
    let afterDelete = await store.fetch(indexName, namespace, [id1, id2]);
    for (let attempt = 0; attempt < 5 && afterDelete.length > 0; attempt++) {
      await new Promise((r) => setTimeout(r, 1500));
      afterDelete = await store.fetch(indexName, namespace, [id1, id2]);
    }
    expect(afterDelete.length).toBe(0);
  }, 45000);
}
