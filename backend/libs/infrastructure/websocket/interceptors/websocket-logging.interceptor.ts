import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import type { Socket } from 'socket.io';

@Injectable()
export class WebsocketLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(WebsocketLoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'ws') {
      return next.handle();
    }

    const ws = context.switchToWs();
    const client = ws.getClient<Socket>();
    const pattern = ws.getPattern();
    const start = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          this.logger.debug(
            `WS ${pattern} (${client?.id ?? 'unknown'}) ${Date.now() - start}ms`,
          );
        },
        error: (err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          this.logger.warn(
            `WS ${pattern} (${client?.id ?? 'unknown'}) failed in ${Date.now() - start}ms: ${msg}`,
          );
        },
      }),
    );
  }
}
