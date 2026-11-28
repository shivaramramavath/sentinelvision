import { ArgumentsHost, Catch, Logger } from '@nestjs/common';
import { BaseWsExceptionFilter, WsException } from '@nestjs/websockets';
import type { Socket } from 'socket.io';

@Catch()
export class WebsocketExceptionFilter extends BaseWsExceptionFilter {
  private readonly logger = new Logger(WebsocketExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const client = host.switchToWs().getClient<Socket>();
    const message =
      exception instanceof WsException
        ? exception.getError()
        : exception instanceof Error
          ? exception.message
          : 'WebSocket error';

    this.logger.warn(
      `WS exception for socket ${client?.id ?? 'unknown'}: ${
        typeof message === 'string' ? message : JSON.stringify(message)
      }`,
    );

    if (client && typeof client.emit === 'function') {
      client.emit('exception', {
        status: 'error',
        message: typeof message === 'string' ? message : 'WebSocket error',
      });
    }
  }
}
