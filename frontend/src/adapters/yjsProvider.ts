'use client';

import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { getStoredAuthToken } from './apiClient';

const YJS_WS_URL = process.env.NEXT_PUBLIC_YJS_WS_URL ?? '';
const MESSAGE_SYNC = 0;

export class IdamYjsProvider {
  private ws: WebSocket | null = null;
  private doc: Y.Doc;
  private updateHandler: (update: Uint8Array, origin: unknown) => void;

  constructor(doc: Y.Doc, slug: string, roomId: string) {
    this.doc = doc;
    this.updateHandler = (update: Uint8Array, origin: unknown) => {
      if (origin === this || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return;
      }
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      syncProtocol.writeUpdate(encoder, update);
      this.ws.send(encoding.toUint8Array(encoder));
    };

    const token = getStoredAuthToken();
    if (!YJS_WS_URL || !token || typeof WebSocket === 'undefined') {
      return;
    }

    const url = `${YJS_WS_URL}?slug=${encodeURIComponent(slug)}&roomId=${encodeURIComponent(
      roomId
    )}&token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';

    ws.onopen = () => {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      syncProtocol.writeSyncStep1(encoder, this.doc);
      ws.send(encoding.toUint8Array(encoder));
    };

    ws.onmessage = (event) => {
      const data = new Uint8Array(event.data as ArrayBuffer);
      const decoder = decoding.createDecoder(data);
      const messageType = decoding.readVarUint(decoder);
      if (messageType === MESSAGE_SYNC) {
        const replyEncoder = encoding.createEncoder();
        encoding.writeVarUint(replyEncoder, MESSAGE_SYNC);
        syncProtocol.readSyncMessage(decoder, replyEncoder, this.doc, this);
        if (encoding.length(replyEncoder) > 1 && ws.readyState === WebSocket.OPEN) {
          ws.send(encoding.toUint8Array(replyEncoder));
        }
      }
    };

    this.doc.on('update', this.updateHandler);
    this.ws = ws;
  }

  public destroy(): void {
    this.doc.off('update', this.updateHandler);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
