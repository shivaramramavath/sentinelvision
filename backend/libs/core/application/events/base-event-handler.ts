import { Logger } from '@nestjs/common';

export abstract class BaseEventHandler {
  protected readonly logger: Logger;

  protected constructor(context: string) {
    this.logger = new Logger(context);
  }

  protected async runSafely(
    eventName: string,
    fn: () => Promise<void>,
    onError?: (err: unknown) => Promise<void> | void,
  ): Promise<void> {
    try {
      await fn();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Event handler error for ${eventName}: ${msg}`);
      if (onError) {
        await onError(err);
      }
    }
  }
}
