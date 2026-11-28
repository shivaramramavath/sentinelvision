import { Inject, Injectable } from '@nestjs/common';
import type { Emitter } from '@socket.io/redis-emitter';
import { BaseSocketPublisher } from './base/base.socket.publisher.js';
import {
  REALTIME_NAMESPACE,
  WEBSOCKET_EMITTER,
} from './websocket.constants.js';

@Injectable()
export class WebSocketPublisher extends BaseSocketPublisher {
  constructor(@Inject(WEBSOCKET_EMITTER) emitter: Emitter) {
    super(WebSocketPublisher.name, emitter, REALTIME_NAMESPACE);
  }
}
