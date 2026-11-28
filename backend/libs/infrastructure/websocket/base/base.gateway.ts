import { Logger } from '@nestjs/common';
import type {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { WebSocketServer } from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';

export abstract class BaseGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  protected server!: Namespace;

  protected readonly logger: Logger;

  protected constructor(context: string) {
    this.logger = new Logger(context);
  }

  afterInit(server: Namespace): void {
    this.server = server;
    this.onGatewayReady(server);
    this.logger.log(
      `WebSocket gateway initialized on namespace ${server.name}`,
    );
  }

  async handleConnection(client: Socket): Promise<void> {
    this.logger.debug(`Client connecting: ${client.id}`);
    await this.onClientConnected(client);
  }

  async handleDisconnect(client: Socket): Promise<void> {
    this.logger.debug(`Client disconnected: ${client.id}`);
    await this.onClientDisconnected(client);
  }

  protected onGatewayReady(_server: Namespace): void {
    // Subclasses may register middleware or hooks here.
  }

  protected async onClientConnected(_client: Socket): Promise<void> {
    // Subclasses may auto-join rooms or emit initial state.
  }

  protected async onClientDisconnected(_client: Socket): Promise<void> {
    // Subclasses may clean up per-connection state.
  }
}
