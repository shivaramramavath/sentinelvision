import { describe, expect, it } from 'vitest';
import { RequestContext } from '../../libs/common/context/request-context.js';
import { AppException } from '../../libs/core/application/exceptions/base.exception.js';
import {
  BasePublisher,
  type PublishChannels,
} from '../../libs/infrastructure/messaging/publishers/base.publisher.js';
import type { EventEnvelope } from '../../libs/infrastructure/messaging/publishers/publisher.interface.js';

interface TestDomainEvent {
  cameraId: string;
  status: string;
}

class TestCameraStatusPublisher extends BasePublisher<TestDomainEvent> {
  protected readonly eventName = 'camera.status';
  protected readonly schemaVersion = 1;

  constructor(
    public readonly emittedDomain: EventEnvelope[] = [],
    public readonly emittedKafka: {
      topic: string;
      key: string;
      envelope: EventEnvelope;
    }[] = [],
    public readonly emittedRealtime: {
      room: string;
      event: string;
      envelope: EventEnvelope;
    }[] = [],
  ) {
    super(
      {
        emit: (_name, env) => {
          emittedDomain.push(env);
        },
      },
      {
        publishKafka: async (topic, key, env) => {
          emittedKafka.push({ topic, key, envelope: env });
        },
      },
      {
        publishRealtime: async (room, event, env) => {
          emittedRealtime.push({ room, event, envelope: env });
        },
      },
    );
  }

  protected validate(event: TestDomainEvent): void {
    if (!event.cameraId) {
      throw new AppException(
        'EVENT_SCHEMA_INVALID',
        'cameraId is required',
        400,
      );
    }
  }

  protected toPayload(event: TestDomainEvent): Record<string, unknown> {
    return { cameraId: event.cameraId, status: event.status };
  }

  protected channels(event: TestDomainEvent): PublishChannels {
    return {
      domain: true,
      kafka: { topic: 'camera.events', key: event.cameraId },
      realtime: { room: `camera:${event.cameraId}`, event: 'camera.status' },
    };
  }
}

describe('BasePublisher', () => {
  it('adds envelope metadata and publishes to configured channels', async () => {
    const pub = new TestCameraStatusPublisher();

    const env = await RequestContext.run({ requestId: 'req-123' }, () =>
      pub.publish({ cameraId: 'cam-1', status: 'online' }),
    );

    expect(env.eventId).toBeTruthy();
    expect(env.schemaVersion).toBe(1);
    expect(env.requestId).toBe('req-123');
    expect(env.eventName).toBe('camera.status');
    expect(pub.emittedDomain).toHaveLength(1);
    expect(pub.emittedKafka).toHaveLength(1);
    expect(pub.emittedRealtime).toHaveLength(1);
  });

  it('rejects invalid event payloads before publishing', async () => {
    const pub = new TestCameraStatusPublisher();
    await expect(
      pub.publish({ cameraId: '', status: 'online' }),
    ).rejects.toThrow(/cameraId is required/);
    expect(pub.emittedDomain).toHaveLength(0);
  });
});
