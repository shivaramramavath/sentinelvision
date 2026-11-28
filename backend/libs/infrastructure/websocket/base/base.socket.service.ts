import { Logger } from '@nestjs/common';
import type { Namespace, Socket } from 'socket.io';

export abstract class BaseSocketService {
  protected readonly logger: Logger;

  protected constructor(context: string) {
    this.logger = new Logger(context);
  }

  protected async joinRoom(client: Socket, room: string): Promise<void> {
    await client.join(room);
    this.logger.debug(`Socket ${client.id} joined room ${room}`);
  }

  protected async leaveRoom(client: Socket, room: string): Promise<void> {
    await client.leave(room);
    this.logger.debug(`Socket ${client.id} left room ${room}`);
  }

  protected async disconnectRoom(
    namespace: Namespace,
    room: string,
    close = true,
  ): Promise<void> {
    namespace.in(room).disconnectSockets(close);
    this.logger.debug(`Disconnected sockets in room ${room}`);
  }
}
