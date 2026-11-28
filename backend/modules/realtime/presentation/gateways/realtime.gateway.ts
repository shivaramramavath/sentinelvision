import { UseFilters, UseInterceptors } from '@nestjs/common';
import { WebSocketGateway } from '@nestjs/websockets';
import {
  BaseGateway,
  REALTIME_NAMESPACE,
  WebsocketExceptionFilter,
  WebsocketLoggingInterceptor,
} from '../../../../libs/infrastructure/websocket/index.js';

@UseFilters(WebsocketExceptionFilter)
@UseInterceptors(WebsocketLoggingInterceptor)
@WebSocketGateway({ namespace: REALTIME_NAMESPACE })
export class RealtimeGateway extends BaseGateway {
  constructor() {
    super(RealtimeGateway.name);
  }
}
