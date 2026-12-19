import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { Server as HttpServer } from 'node:http';
import { io as ioc, type Socket } from 'socket.io-client';
import WebSocket from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { AppModule } from './app.module';
import { RedisIoAdapter } from './realtime/redis-io.adapter';
import { YjsGateway } from './yjs/yjs.gateway';
import { signIdamToken } from './common/jwt';

const MESSAGE_SYNC = 0;

function connectYjsClient(url: string, doc: Y.Doc): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';

    const onDocUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === 'remote' || ws.readyState !== WebSocket.OPEN) return;
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, MESSAGE_SYNC);
      syncProtocol.writeUpdate(enc, update);
      ws.send(encoding.toUint8Array(enc));
    };
    doc.on('update', onDocUpdate);

    ws.on('open', () => {
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, MESSAGE_SYNC);
      syncProtocol.writeSyncStep1(enc, doc);
      ws.send(encoding.toUint8Array(enc));
      resolve(ws);
    });

    ws.on('message', (raw: Buffer) => {
      const dec = decoding.createDecoder(new Uint8Array(raw));
      const msgType = decoding.readVarUint(dec);
      if (msgType === MESSAGE_SYNC) {
        const reply = encoding.createEncoder();
        encoding.writeVarUint(reply, MESSAGE_SYNC);
        syncProtocol.readSyncMessage(dec, reply, doc, 'remote');
        if (encoding.length(reply) > 1 && ws.readyState === WebSocket.OPEN) {
          ws.send(encoding.toUint8Array(reply));
        }
      }
    });

    ws.on('error', reject);
    ws.on('close', () => doc.off('update', onDocUpdate));
  });
}

describe('Idam Real-Time WebSockets & Yjs CRDT (Phase 5)', () => {
  let app: INestApplication;
  let port: number;
  let tokenA: string;
  let tokenB: string;
  let guestToken: string;

  beforeAll(async () => {
    delete process.env.DATABASE_URL;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    const adapter = new RedisIoAdapter(app);
    app.useWebSocketAdapter(adapter);

    const httpServer = app.getHttpServer() as HttpServer;
    app.get(YjsGateway).attachToHttpServer(httpServer);

    await app.init();
    await app.listen(0);
    const addr = httpServer.address();
    port = typeof addr === 'object' && addr ? addr.port : 4099;

    tokenA = signIdamToken({
      sub: 'user-a',
      name: 'Alice',
      role: 'OWNER',
      workspaceSlug: 'idam-hq',
    });
    tokenB = signIdamToken({
      sub: 'user-b',
      name: 'Bob',
      role: 'MEMBER',
      workspaceSlug: 'idam-hq',
    });
    guestToken = signIdamToken({
      sub: 'guest-1',
      name: 'Guest Viewer',
      role: 'GUEST',
      workspaceSlug: 'idam-hq',
      allowedRoomId: 'room-design-studio',
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('broadcasts movement deltas, forms ephemeral huddles, and isolates Guests', async () => {
    const clientA: Socket = ioc(`http://127.0.0.1:${port}`, {
      auth: { token: tokenA },
      transports: ['websocket'],
    });
    const clientB: Socket = ioc(`http://127.0.0.1:${port}`, {
      auth: { token: tokenB },
      transports: ['websocket'],
    });
    const clientGuest: Socket = ioc(`http://127.0.0.1:${port}`, {
      auth: { token: guestToken },
      transports: ['websocket'],
    });

    await Promise.all([
      new Promise<void>((r) => clientA.on('connect', () => r())),
      new Promise<void>((r) => clientB.on('connect', () => r())),
      new Promise<void>((r) => clientGuest.on('connect', () => r())),
    ]);

    let guestGotFloorDelta = false;
    clientGuest.on('presence:delta', () => {
      guestGotFloorDelta = true;
    });

    clientA.emit('workspace:join', { workspaceSlug: 'idam-hq' });
    clientB.emit('workspace:join', { workspaceSlug: 'idam-hq' });
    clientGuest.emit('workspace:join', { workspaceSlug: 'idam-hq' });

    await new Promise((r) => setTimeout(r, 80));

    const deltaPromise = new Promise<{ id: string; x: number; y: number }>((resolve) => {
      clientB.on('presence:delta', ({ deltas }: { deltas: Array<{ id: string; x: number; y: number }> }) => {
        const found = deltas.find((d) => d.id === 'user-a');
        if (found) resolve(found);
      });
    });

    const huddlePromise = new Promise<string | null>((resolve) => {
      clientB.on('huddle:updated', ({ huddleId }: { huddleId: string | null }) => {
        if (huddleId) resolve(huddleId);
      });
    });

    // Move B onto Oak Huddle Mat, then move A right next to B
    clientB.emit('avatar:move', { x: 1060, y: 520, vx: 0, vy: 0, seq: 1 });
    clientA.emit('avatar:move', { x: 1080, y: 530, vx: 10, vy: 0, seq: 1 });

    const delta = await deltaPromise;
    expect(delta.x).toBe(1080);
    expect(delta.y).toBe(530);

    const huddleId = await huddlePromise;
    expect(huddleId).toContain('huddle-');

    // Guest never received floorplan presence deltas
    expect(guestGotFloorDelta).toBe(false);

    // Gentle knock & reply
    const knockPromise = new Promise<{ id: string; fromUserId: string }>((resolve) => {
      clientB.on('interaction:knocked', (k: { id: string; fromUserId: string }) => resolve(k));
    });
    const resolvedPromise = new Promise<{ action: string }>((resolve) => {
      clientA.on('interaction:knock_resolved', (r: { action: string }) => resolve(r));
    });

    clientA.emit('interaction:knock', { targetUserId: 'user-b' });
    const knock = await knockPromise;
    expect(knock.fromUserId).toBe('user-a');
    clientB.emit('interaction:knock_reply', { knockId: knock.id, action: 'ACCEPT' });
    const resolved = await resolvedPromise;
    expect(resolved.action).toBe('ACCEPT');

    clientA.disconnect();
    clientB.disconnect();
    clientGuest.disconnect();
  });

  it('syncs Yjs CRDT scratchpad across room clients and blocks unauthorized Guest room', async () => {
    const doc1 = new Y.Doc();
    const doc2 = new Y.Doc();

    const ws1 = await connectYjsClient(
      `ws://127.0.0.1:${port}/yjs?slug=idam-hq&roomId=room-design-studio&token=${encodeURIComponent(
        tokenA
      )}`,
      doc1
    );
    const ws2 = await connectYjsClient(
      `ws://127.0.0.1:${port}/yjs?slug=idam-hq&roomId=room-design-studio&token=${encodeURIComponent(
        tokenB
      )}`,
      doc2
    );

    await new Promise((r) => setTimeout(r, 80));

    // Mutate CRDT on Client 1 -> verify Client 2 converges
    doc1.transact(() => {
      const t = doc1.getText('scratchpad');
      t.insert(0, '[Synced Line] ');
    });

    await new Promise((r) => setTimeout(r, 100));
    expect(doc2.getText('scratchpad').toString()).toContain('[Synced Line]');

    // Guest attempting to connect to unauthorized room-war-room is rejected
    await expect(
      new Promise((_, reject) => {
        const badWs = new WebSocket(
          `ws://127.0.0.1:${port}/yjs?slug=idam-hq&roomId=room-war-room&token=${encodeURIComponent(
            guestToken
          )}`
        );
        badWs.on('error', reject);
        badWs.on('unexpected-response', () => reject(new Error('403 Forbidden')));
      })
    ).rejects.toThrow();

    ws1.close();
    ws2.close();
    doc1.destroy();
    doc2.destroy();
  });
});
