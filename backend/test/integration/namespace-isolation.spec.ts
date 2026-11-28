import { describe, expect, it } from 'vitest';
import { createTestNamespace } from '../support/namespace.js';
import { runRedisCommands } from '../support/redis-test-client.js';

describe('TestNamespace isolation (real Redis DB 15)', () => {
  it('isolates keys between namespaces and cleans up only its own prefix', async () => {
    const nsA = createTestNamespace();
    const nsB = createTestNamespace();

    try {
      expect(nsA.runId).not.toBe(nsB.runId);
      expect(nsA.mongoDb).toBe(`sentinel_test_${nsA.runId}`);
      expect(nsA.topicPrefix).toBe(`test.${nsA.runId}.`);

      await runRedisCommands([
        ['SELECT', String(nsA.redisDb)],
        ['SET', `${nsA.redisPrefix}session`, 'alpha'],
        ['SET', `${nsB.redisPrefix}session`, 'beta'],
      ]);

      const [, valAFromB] = await runRedisCommands([
        ['SELECT', String(nsB.redisDb)],
        ['GET', `${nsB.redisPrefix}session`],
      ]);
      expect(valAFromB).toBe('beta');

      await nsA.cleanup();

      const [, aAfterCleanup, bAfterCleanup] = await runRedisCommands([
        ['SELECT', String(nsB.redisDb)],
        ['GET', `${nsA.redisPrefix}session`],
        ['GET', `${nsB.redisPrefix}session`],
      ]);
      expect(aAfterCleanup).toBeNull();
      expect(bAfterCleanup).toBe('beta');
    } finally {
      await nsA.cleanup();
      await nsB.cleanup();
    }
  });
});
