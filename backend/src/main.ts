import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { Server as HttpServer } from 'node:http';
import { AppModule } from './app.module';
import { RedisIoAdapter } from './realtime/redis-io.adapter';
import { YjsGateway } from './yjs/yjs.gateway';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
    credentials: true,
  });

  const redisAdapter = new RedisIoAdapter(app);
  const redisEnabled = await redisAdapter.connectToRedis(process.env.REDIS_URL);
  app.useWebSocketAdapter(redisAdapter);

  const httpServer = app.getHttpServer() as HttpServer;
  const yjsGateway = app.get(YjsGateway);
  yjsGateway.attachToHttpServer(httpServer);

  const port = Number(process.env.API_PORT ?? 4000);
  await app.listen(port);
  console.log(
    `Idam API listening on http://localhost:${port} (Socket.io Redis: ${redisEnabled ? 'ON' : 'in-memory'})`
  );
}

void bootstrap();
