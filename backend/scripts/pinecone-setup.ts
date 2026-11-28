import { Pinecone } from '@pinecone-database/pinecone';
import { loadEnv } from '../libs/configuration/env.schema.js';

export const EMBEDDING_DIM = 512;

async function ensureIndexes(): Promise<void> {
  const config = loadEnv();
  const pc = new Pinecone({ apiKey: config.PINECONE_API_KEY });
  const existing = await pc.listIndexes();
  const existingNames = new Set(
    (existing.indexes ?? []).map((idx) => idx.name),
  );

  const targets = [
    { name: config.PINECONE_INDEX_FACE, dim: EMBEDDING_DIM },
    { name: config.PINECONE_INDEX_REID, dim: EMBEDDING_DIM },
  ];

  for (const target of targets) {
    if (existingNames.has(target.name)) {
      console.log(
        `[pinecone-setup] Index "${target.name}" already exists (no changes).`,
      );
      continue;
    }

    console.log(
      `[pinecone-setup] Creating index "${target.name}" (dim=${target.dim}, metric=${config.PINECONE_METRIC})...`,
    );
    await pc.createIndex({
      name: target.name,
      dimension: target.dim,
      metric: config.PINECONE_METRIC,
      spec: {
        serverless: {
          cloud: 'aws',
          region: 'us-east-1',
        },
      },
      suppressConflicts: true,
      waitUntilReady: true,
    });
    console.log(`[pinecone-setup] Index "${target.name}" ready.`);
  }
}

void ensureIndexes().catch((err: unknown) => {
  console.error(
    '[pinecone-setup] Failed:',
    err instanceof Error ? err.message : err,
  );
  process.exit(1);
});
