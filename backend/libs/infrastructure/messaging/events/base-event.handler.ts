import type { IEventValidator } from '../../../common/events/event-validator.js';

export interface EventMessageContext {
  topic: string;
  headers: Record<string, string | undefined>;
}

export abstract class BaseEventHandler<TPayload> {
  constructor(
    protected readonly topic: string,
    protected readonly validator: IEventValidator,
  ) {}

  async process(
    rawPayload: unknown,
    rawHeaders: Record<string, Buffer | string | undefined> = {},
  ): Promise<void> {
    const payload = this.validator.assertValid<TPayload>(
      this.topic,
      rawPayload,
    );
    const headers = this.extractHeaders(rawHeaders);
    await this.handle(payload, { topic: this.topic, headers });
  }

  protected extractHeaders(
    rawHeaders: Record<string, Buffer | string | undefined>,
  ): Record<string, string | undefined> {
    const result: Record<string, string | undefined> = {};
    for (const [key, value] of Object.entries(rawHeaders)) {
      if (value === undefined) {
        result[key] = undefined;
      } else if (Buffer.isBuffer(value)) {
        result[key] = value.toString('utf8');
      } else {
        result[key] = value;
      }
    }
    return result;
  }

  protected abstract handle(
    payload: TPayload,
    context: EventMessageContext,
  ): Promise<void>;
}
