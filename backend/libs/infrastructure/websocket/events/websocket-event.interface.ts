export interface IWebSocketEvent<TPayload = unknown> {
  event: string;
  payload: TPayload;
  timestamp: string;
  room?: string;
}

export interface IRealtimePublisher {
  emitToUser<TEvent extends RealtimeEventName>(
    userId: string,
    event: TEvent,
    payload: RealtimeEventPayload<TEvent>,
  ): Promise<void>;

  emitToRole<TEvent extends RealtimeEventName>(
    role: string,
    event: TEvent,
    payload: RealtimeEventPayload<TEvent>,
  ): Promise<void>;

  emitToRoom<TEvent extends RealtimeEventName>(
    room: string,
    event: TEvent,
    payload: RealtimeEventPayload<TEvent>,
  ): Promise<void>;

  emitToAll<TEvent extends RealtimeEventName>(
    event: TEvent,
    payload: RealtimeEventPayload<TEvent>,
  ): Promise<void>;
}

import type {
  RealtimeEventName,
  RealtimeEventPayload,
} from './websocket-event.types.js';
