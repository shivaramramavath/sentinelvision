import { UseFilters, UseInterceptors } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import {
  BaseGateway,
  CLIENT_SOCKET_EVENTS,
  REALTIME_NAMESPACE,
  WebsocketExceptionFilter,
  WebsocketLoggingInterceptor,
} from '../../../../libs/infrastructure/websocket/index.js';
import {
  RoomManagerService,
  type RoomActionResult,
} from '../../application/services/room-manager.service.js';
import type { AuthenticatedSocketData } from '../../domain/interfaces/socket-user.interface.js';
import { SocketAuthMiddleware } from '../middleware/socket-auth.middleware.js';

interface CaseSubscribePayload {
  caseId?: string;
}

interface CameraSubscribePayload {
  cameraId?: string;
}

interface UnsubscribePayload {
  room?: string;
}

@UseFilters(WebsocketExceptionFilter)
@UseInterceptors(WebsocketLoggingInterceptor)
@WebSocketGateway({ namespace: REALTIME_NAMESPACE })
export class RealtimeGateway extends BaseGateway {
  constructor(
    private readonly socketAuthMiddleware: SocketAuthMiddleware,
    private readonly roomManager: RoomManagerService,
  ) {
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
    await this.roomManager.joinDefaultRooms(client, user);
  }

  @SubscribeMessage(CLIENT_SOCKET_EVENTS.SubscribeCase)
  async handleSubscribeCase(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: CaseSubscribePayload | string,
  ): Promise<RoomActionResult> {
    const caseId =
      typeof payload === 'string' ? payload : (payload?.caseId ?? '');
    return this.roomManager.joinAuthorizedRoom(client, `case:${caseId}`);
  }

  @SubscribeMessage(CLIENT_SOCKET_EVENTS.SubscribeCamera)
  async handleSubscribeCamera(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: CameraSubscribePayload | string,
  ): Promise<RoomActionResult> {
    const cameraId =
      typeof payload === 'string' ? payload : (payload?.cameraId ?? '');
    return this.roomManager.joinAuthorizedRoom(client, `camera:${cameraId}`);
  }

  @SubscribeMessage(CLIENT_SOCKET_EVENTS.Unsubscribe)
  async handleUnsubscribe(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: UnsubscribePayload | string,
  ): Promise<RoomActionResult> {
    const room = typeof payload === 'string' ? payload : (payload?.room ?? '');
    return this.roomManager.leaveAuthorizedRoom(client, room);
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
