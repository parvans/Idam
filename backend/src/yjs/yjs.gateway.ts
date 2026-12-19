import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import type { Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { verifyIdamToken } from '../common/jwt';
import { DataStoreService } from '../storage/data-store.service';

const MESSAGE_SYNC = 0;

interface RoomDocEntry {
  doc: Y.Doc;
  clients: Set<WebSocket>;
  saveTimer: ReturnType<typeof setTimeout> | null;
  slug: string;
  roomId: string;
}

@Injectable()
export class YjsGateway implements OnModuleDestroy {
  private wss = new WebSocketServer({ noServer: true });
  private rooms = new Map<string, RoomDocEntry>();
  private attachedServers = new WeakSet<HttpServer>();

  constructor(@Inject(DataStoreService) private readonly store: DataStoreService) {}

  public attachToHttpServer(httpServer: HttpServer): void {
    if (this.attachedServers.has(httpServer)) return;
    this.attachedServers.add(httpServer);

    httpServer.prependListener(
      'upgrade',
      (req: IncomingMessage, socket: Duplex, head: Buffer) => {
        const urlStr = req.url ?? '';
        if (!urlStr.startsWith('/yjs')) return;

        const parsedUrl = new URL(urlStr, 'http://localhost');
        const slug = parsedUrl.searchParams.get('slug') ?? 'idam-hq';
        const roomId = parsedUrl.searchParams.get('roomId') ?? '';
        const token = parsedUrl.searchParams.get('token') ?? '';

        const user = token ? verifyIdamToken(token) : null;
        if (!user || !roomId) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        if (
          user.role === 'GUEST' &&
          (slug !== user.workspaceSlug || roomId !== user.allowedRoomId)
        ) {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }

        this.wss.handleUpgrade(req, socket, head, (ws) => {
          void this.handleClientConnection(ws, slug, roomId);
        });
      }
    );
  }

  onModuleDestroy() {
    for (const entry of this.rooms.values()) {
      if (entry.saveTimer) clearTimeout(entry.saveTimer);
      entry.doc.destroy();
    }
    this.rooms.clear();
    this.wss.close();
  }

  private async getOrCreateRoom(slug: string, roomId: string): Promise<RoomDocEntry> {
    const key = `${slug}:${roomId}`;
    const existing = this.rooms.get(key);
    if (existing) return existing;

    const doc = new Y.Doc();
    const snapshotB64 = await this.store.getRoomYjsSnapshot(slug, roomId);
    if (snapshotB64) {
      Y.applyUpdate(doc, Buffer.from(snapshotB64, 'base64'), 'persistence');
    } else {
      const artifact = await this.store.getRoomArtifact(slug, roomId);
      if (artifact.scratchpad) {
        doc.getText('scratchpad').insert(0, artifact.scratchpad);
      }
    }

    const entry: RoomDocEntry = {
      doc,
      clients: new Set(),
      saveTimer: null,
      slug,
      roomId,
    };

    doc.on('update', (update: Uint8Array, origin: unknown) => {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      syncProtocol.writeUpdate(encoder, update);
      const message = encoding.toUint8Array(encoder);

      for (const client of entry.clients) {
        if (client !== origin && client.readyState === 1) {
          client.send(message);
        }
      }

      if (origin !== 'persistence') {
        this.scheduleSave(entry);
      }
    });

    this.rooms.set(key, entry);
    return entry;
  }

  private scheduleSave(entry: RoomDocEntry): void {
    if (entry.saveTimer) clearTimeout(entry.saveTimer);
    entry.saveTimer = setTimeout(() => {
      void this.flushSave(entry);
    }, 800);
  }

  private async flushSave(entry: RoomDocEntry): Promise<void> {
    const encoded = Buffer.from(Y.encodeStateAsUpdate(entry.doc)).toString('base64');
    const scratchpad = entry.doc.getText('scratchpad').toString();
    await this.store.saveRoomYjsSnapshot(entry.slug, entry.roomId, encoded, scratchpad);
  }

  private async handleClientConnection(
    ws: WebSocket,
    slug: string,
    roomId: string
  ): Promise<void> {
    const entry = await this.getOrCreateRoom(slug, roomId);
    entry.clients.add(ws);

    // Send SyncStep1 immediately
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    syncProtocol.writeSyncStep1(encoder, entry.doc);
    ws.send(encoding.toUint8Array(encoder));

    ws.on('message', (raw: Buffer) => {
      try {
        const data = new Uint8Array(raw);
        const decoder = decoding.createDecoder(data);
        const messageType = decoding.readVarUint(decoder);
        if (messageType === MESSAGE_SYNC) {
          const replyEncoder = encoding.createEncoder();
          encoding.writeVarUint(replyEncoder, MESSAGE_SYNC);
          syncProtocol.readSyncMessage(decoder, replyEncoder, entry.doc, ws);
          if (encoding.length(replyEncoder) > 1) {
            ws.send(encoding.toUint8Array(replyEncoder));
          }
        }
      } catch {
        // Ignore malformed CRDT frames
      }
    });

    ws.on('close', () => {
      entry.clients.delete(ws);
      if (entry.clients.size === 0) {
        if (entry.saveTimer) clearTimeout(entry.saveTimer);
        void this.flushSave(entry);
      }
    });
  }
}
