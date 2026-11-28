import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AjvEventValidator,
  EventValidationError,
  type FramesRawV1,
} from '../../libs/common/events/event-validator.js';
import {
  BaseEventHandler,
  type EventMessageContext,
} from '../../libs/infrastructure/messaging/events/base-event.handler.js';

class TestFramesHandler extends BaseEventHandler<FramesRawV1> {
  public handled: Array<{
    payload: FramesRawV1;
    context: EventMessageContext;
  }> = [];

  protected async handle(
    payload: FramesRawV1,
    context: EventMessageContext,
  ): Promise<void> {
    this.handled.push({ payload, context });
  }
}

const SAMPLES_ROOT = resolve(process.cwd(), '../contracts/events/samples');
const TOPICS = [
  'frames.raw',
  'tracks.updated',
  'matches.candidate',
  'candidates.emitted',
  'camera.events',
  'audit.events',
] as const;

describe('Event contracts (AjvEventValidator + BaseEventHandler)', () => {
  const validator = new AjvEventValidator();

  it.each(TOPICS)(
    'accepts valid.json and rejects invalid-*.json for %s',
    (topic) => {
      const dir = resolve(SAMPLES_ROOT, topic);
      const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
      expect(files).toContain('valid.json');

      const validPayload = JSON.parse(
        readFileSync(resolve(dir, 'valid.json'), 'utf8'),
      ) as unknown;
      expect(validator.validate(`${topic}.v1`, validPayload)).toEqual({
        valid: true,
        errors: [],
      });

      const invalidFiles = files.filter((f) => f.startsWith('invalid-'));
      expect(invalidFiles.length).toBeGreaterThan(0);
      for (const invalidFile of invalidFiles) {
        const invalidPayload = JSON.parse(
          readFileSync(resolve(dir, invalidFile), 'utf8'),
        ) as unknown;
        const res = validator.validate(`${topic}.v1`, invalidPayload);
        expect(res.valid).toBe(false);
        expect(res.errors.length).toBeGreaterThan(0);
      }
    },
  );

  it('BaseEventHandler validates payload, extracts headers, and rejects invalid events', async () => {
    const handler = new TestFramesHandler('frames.raw.v1', validator);
    const valid = JSON.parse(
      readFileSync(resolve(SAMPLES_ROOT, 'frames.raw/valid.json'), 'utf8'),
    ) as unknown;

    await handler.process(valid, {
      'x-trace-id': Buffer.from('trace-123', 'utf8'),
      'x-source': 'sampler',
    });

    expect(handler.handled).toHaveLength(1);
    expect(handler.handled[0]?.context.headers).toEqual({
      'x-trace-id': 'trace-123',
      'x-source': 'sampler',
    });

    const invalid = JSON.parse(
      readFileSync(
        resolve(SAMPLES_ROOT, 'frames.raw/invalid-missing-field.json'),
        'utf8',
      ),
    ) as unknown;
    await expect(handler.process(invalid)).rejects.toThrow(
      EventValidationError,
    );
  });
});
