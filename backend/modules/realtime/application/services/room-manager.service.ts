import { Inject, Injectable } from '@nestjs/common';
import type { Socket } from 'socket.io';
import {
  BaseSocketService,
  ROOM_POLICY,
} from '../../../../libs/infrastructure/websocket/index.js';
import type { IRoomPolicy } from '../../domain/interfaces/room-policy.interface.js';
import type {
  AuthenticatedSocketData,
  SocketAuthUser,
} from '../../domain/interfaces/socket-user.interface.js';

export interface RoomActionResult {
  ok: boolean;
  room?: string;
  error?: string;
}

@Injectable()
export class RoomManagerService extends BaseSocketService {
  constructor(
    @Inject(ROOM_POLICY)
    private readonly roomPolicy: IRoomPolicy,
  ) {
    super(RoomManagerService.name);
  }

  async joinDefaultRooms(client: Socket, user: SocketAuthUser): Promise<void> {
    await client.join([
      `user:${user.userId}`,
      `sid:${user.sid}`,
      `role:${user.role}`,
    ]);
    this.logger.debug(
      `Socket ${client.id} joined default rooms for user ${user.userId} (${user.role})`,
    );
  }

  async joinAuthorizedRoom(
    client: Socket,
    room: string,
  ): Promise<RoomActionResult> {
    const user = (client.data as AuthenticatedSocketData).user;
    if (!user) {
      return { ok: false, error: 'Unauthorized' };
    }

    const allowed = await this.roomPolicy.canJoin({ room, user });
    if (!allowed) {
      this.logger.warn(
        `Denied socket ${client.id} (user ${user.userId}, role ${user.role}) joining room ${room}`,
      );
      client.emit('exception', {
        status: 'error',
        message: 'Forbidden',
        room,
      });
      return { ok: false, room, error: 'Forbidden' };
    }

    await this.joinRoom(client, room);
    return { ok: true, room };
  }

  async leaveAuthorizedRoom(
    client: Socket,
    room: string,
  ): Promise<RoomActionResult> {
    if (
      room.startsWith('user:') ||
      room.startsWith('sid:') ||
      room.startsWith('role:')
    ) {
      return { ok: false, room, error: 'Cannot leave system room' };
    }

    await this.leaveRoom(client, room);
    return { ok: true, room };
  }
}
