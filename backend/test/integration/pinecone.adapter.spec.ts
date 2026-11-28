import { beforeAll, describe } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { PineconeAdapter } from '../../libs/infrastructure/external/vector/pinecone.adapter.js';
import { runVectorStoreContractTests } from './vector-store.contract.js';

describe('PineconeAdapter (IVectorStore contract)', () => {
  const cfg = loadEnv();
  const adapter = new PineconeAdapter(cfg);

  beforeAll(async () => {
    await adapter.ensureIndex(cfg.PINECONE_INDEX_FACE, cfg.PINECONE_FACE_DIM);
  }, 60000);

  runVectorStoreContractTests(
    () => adapter,
    cfg.PINECONE_INDEX_FACE,
    'test',
    cfg.PINECONE_FACE_DIM,
  );
});
