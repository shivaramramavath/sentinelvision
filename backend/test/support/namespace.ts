import crypto from 'node:crypto';
import { runRedisCommands } from './redis-test-client.js';

export interface TestNamespace {
  runId: string;
  mongoDb: string;
  redisDb: number;
  redisPrefix: string;
  topicPrefix: string;
  pineconeNamespace: string;
  cloudinaryFolder: string;
}

export interface ManagedTestNamespace extends TestNamespace {
  cleanup: () => Promise<void>;
}

export function createTestNamespace(): ManagedTestNamespace {
  const runId = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  const ns: TestNamespace = {
    runId,
    mongoDb: `sentinel_test_${runId}`,
    redisDb: 15,
    redisPrefix: `t:${runId}:`,
    topicPrefix: `test.${runId}.`,
    pineconeNamespace: 'test',
    cloudinaryFolder: 'sentinel/test',
  };

  return {
    ...ns,
    cleanup: async () => {
      let cursor = '0';
      do {
        const [, scanResult] = (await runRedisCommands([
          ['SELECT', String(ns.redisDb)],
          ['SCAN', cursor, 'MATCH', `${ns.redisPrefix}*`, 'COUNT', '100'],
        ])) as [string, [string, string[]]];

        cursor = scanResult[0];
        const keys = scanResult[1];
        if (keys.length > 0) {
          await runRedisCommands([
            ['SELECT', String(ns.redisDb)],
            ['DEL', ...keys],
          ]);
        }
      } while (cursor !== '0');
    },
  };
}

export async function withTestNamespace<T>(
  fn: (ns: TestNamespace) => Promise<T>,
): Promise<T> {
  const ns = createTestNamespace();
  try {
    return await fn(ns);
  } finally {
    await ns.cleanup();
  }
}
