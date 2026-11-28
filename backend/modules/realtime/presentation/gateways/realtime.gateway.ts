import { UseFilters, UseInterceptors } from '@nestjs/common';
import { WebSocketGateway } from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import {
  BaseGateway,
  REALTIME_NAMESPACE,
  WebsocketExceptionFilter,
  WebsocketLoggingInterceptor,
} from '../../../../libs/infrastructure/websocket/index.js';
import type { AuthenticatedSocketData } from '../../domain/interfaces/socket-user.interface.js';
import { SocketAuthMiddleware } from '../middleware/socket-auth.middleware.js';

@UseFilters(WebsocketExceptionFilter)
@UseInterceptors(WebsocketLoggingInterceptor)
@WebSocketGateway({ namespace: REALTIME_NAMESPACE })
export class RealtimeGateway extends BaseGateway {
  constructor(private readonly socketAuthMiddleware: SocketAuthMiddleware) {
    super(RealtimeGateway.name);
  }

  protected override onGatewayReady(server: Namespace): void {
    server.use((socket, next) => {
      void this.socketAuthMiddleware.createMiddleware()(socket, next);
    });
  }

  protected override async onClientConnected(client: Socket): Promise<void> {
    const user = (client.data as AuthenticatedSocketData).user;
    if (!user) {
      client.disconnect(true);
      return;
    }
    await client.join([
      `user:${user.userId}`,
      `sid:${user.sid}`,
      `role:${user.role}`,
    ]);
  }

  async disconnectSession(sid: string): Promise<void> {
    if (!this.server) return;
    this.server.in(`sid:${sid}`).disconnectSockets(true);
  }

  async disconnectUser(userId: string, exceptSid?: string): Promise<void> {
    if (!this.server) return;
    const target = this.server.in(`user:${userId}`);
    if (exceptSid) {
      target.except(`sid:${exceptSid}`).disconnectSockets(true);
      return;
    }
    target.disconnectSockets(true);
  }
}
