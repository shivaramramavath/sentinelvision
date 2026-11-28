import { Logger } from '@nestjs/common';
import type { Emitter } from '@socket.io/redis-emitter';
import type { IRealtimePublisher } from '../events/websocket-event.interface.js';
import type {
  RealtimeEventName,
  RealtimeEventPayload,
} from '../events/websocket-event.types.js';
import { REALTIME_NAMESPACE } from '../websocket.constants.js';

export abstract class BaseSocketPublisher implements IRealtimePublisher {
  protected readonly logger: Logger;

  protected constructor(
    context: string,
    protected readonly emitter: Emitter,
    protected readonly namespace: string = REALTIME_NAMESPACE,
  ) {
    this.logger = new Logger(context);
  }

  async emitToUser<TEvent extends RealtimeEventName>(
    userId: string,
    event: TEvent,
    payload: RealtimeEventPayload<TEvent>,
  ): Promise<void> {
    await this.emitToRoom(`user:${userId}`, event, payload);
  }

  async emitToRole<TEvent extends RealtimeEventName>(
    role: string,
    event: TEvent,
    payload: RealtimeEventPayload<TEvent>,
  ): Promise<void> {
    await this.emitToRoom(`role:${role}`, event, payload);
  }

  async emitToRoom<TEvent extends RealtimeEventName>(
    room: string,
    event: TEvent,
    payload: RealtimeEventPayload<TEvent>,
  ): Promise<void> {
    this.emitter.of(this.namespace).to(room).emit(event, payload);
    this.logger.debug(`Emitted ${event} to room ${room}`);
  }

  async emitToAll<TEvent extends RealtimeEventName>(
    event: TEvent,
    payload: RealtimeEventPayload<TEvent>,
  ): Promise<void> {
    this.emitter.of(this.namespace).emit(event, payload);
    this.logger.debug(`Emitted ${event} to namespace ${this.namespace}`);
  }
}
