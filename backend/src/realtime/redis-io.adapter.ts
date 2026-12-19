import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import type { ServerOptions } from 'socket.io';

/**
 * Configures Socket.io with Redis Pub/Sub when REDIS_URL is configured and reachable,
 * allowing horizontal multi-instance scaling while falling back cleanly in dev/tests.
 */
export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor: ReturnType<typeof createAdapter> | null = null;
  private pubClient: Redis | null = null; // publish client to send messages to other instances
  private subClient: Redis | null = null; // subscribe client to receive messages from other instances

  constructor(appOrHttpServer: INestApplicationContext) {
    super(appOrHttpServer);
  }

  public async connectToRedis(redisUrl?: string): Promise<boolean> {
    if (!redisUrl) return false;
    try {
      const pub = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 1500,
      });
      const sub = pub.duplicate();
      pub.on('error', () => {});
      sub.on('error', () => {});

      await Promise.all([pub.connect(), sub.connect()]);
      this.pubClient = pub;
      this.subClient = sub;
      this.adapterConstructor = createAdapter(pub, sub);
      return true;
    } catch {
      await this.close();
      return false;
    }
  }

  override createIOServer(port: number, options?: ServerOptions) {
    const server = super.createIOServer(port, {
      ...options,
      destroyUpgrade: false,
      cors: {
        origin: process.env.CORS_ORIGIN ?? '*',
        credentials: true,
      },
    });
    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }
    return server;
  }

  public async close(): Promise<void> {
    try {
      await this.pubClient?.quit();
      await this.subClient?.quit();
    } catch {
      // Ignore cleanup errors
    }
    this.pubClient = null;
    this.subClient = null;
  }
}
