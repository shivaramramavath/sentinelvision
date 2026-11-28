import { INestApplicationContext, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';
import type { AppConfig } from '../../../configuration/env.schema.js';
import { createRedisOptions } from '../../redis/redis.config.js';
import { createWebsocketConfig } from '../websocket.config.js';

export class RedisIoAdapter extends IoAdapter {
  private readonly redisLogger = new Logger(RedisIoAdapter.name);
  private adapterConstructor: ReturnType<typeof createAdapter> | null = null;
  private pubClient: Redis | null = null;
  private subClient: Redis | null = null;

  constructor(
    appOrHttpServer: INestApplicationContext,
    private readonly config: AppConfig,
  ) {
    super(appOrHttpServer);
  }

  async connectToRedis(): Promise<void> {
    if (this.adapterConstructor) {
      return;
    }

    const options = createRedisOptions(this.config);
    const pubClient = new Redis(options);
    const subClient = pubClient.duplicate();

    pubClient.on('error', (err: Error) =>
      this.redisLogger.warn(`Socket.IO pub Redis error: ${err.message}`),
    );
    subClient.on('error', (err: Error) =>
      this.redisLogger.warn(`Socket.IO sub Redis error: ${err.message}`),
    );

    await Promise.all([
      pubClient.status === 'ready'
        ? Promise.resolve()
        : new Promise<void>((resolve, reject) => {
            pubClient.once('ready', () => resolve());
            pubClient.once('error', reject);
          }),
      subClient.status === 'ready'
        ? Promise.resolve()
        : new Promise<void>((resolve, reject) => {
            subClient.once('ready', () => resolve());
            subClient.once('error', reject);
          }),
    ]);

    this.pubClient = pubClient;
    this.subClient = subClient;
    this.adapterConstructor = createAdapter(pubClient, subClient);
    this.redisLogger.log('Socket.IO Redis adapter connected');
  }

  createIOServer(port: number, options?: ServerOptions): Server {
    const wsConfig = createWebsocketConfig(this.config);
    const allowlist = new Set(wsConfig.corsOrigins);

    const serverOptions = {
      ...options,
      pingInterval: wsConfig.pingIntervalMs,
      pingTimeout: wsConfig.pingTimeoutMs,
      cors: {
        origin: (
          origin: string | undefined,
          callback: (err: Error | null, allow?: boolean) => void,
        ) => {
          if (!origin || allowlist.has(origin)) {
            callback(null, true);
            return;
          }
          callback(null, false);
        },
        credentials: true,
      },
    } as ServerOptions;

    const server = super.createIOServer(port, serverOptions) as Server;

    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }

    return server;
  }

  async close(): Promise<void> {
    const tasks: Promise<unknown>[] = [];
    if (this.subClient) {
      tasks.push(this.subClient.quit().catch(() => undefined));
      this.subClient = null;
    }
    if (this.pubClient) {
      tasks.push(this.pubClient.quit().catch(() => undefined));
      this.pubClient = null;
    }
    await Promise.all(tasks);
    this.adapterConstructor = null;
  }
}
