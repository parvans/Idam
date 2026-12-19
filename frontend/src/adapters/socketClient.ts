'use client';

import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  DeskState,
  ServerToClientEvents,
} from '@idam/shared';
import { getStoredAuthToken } from './apiClient';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? '';

export type IdamSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let activeClient: IdamSocketClient | null = null;
export function getActiveSocketClient(): IdamSocketClient | null {
  return activeClient;
}
function setActiveSocketClient(client: IdamSocketClient | null): void {
  activeClient = client;
}

export class IdamSocketClient {
  private socket: IdamSocket | null = null;
  private lastMoveSentAt = 0;
  private seq = 0;

  public connect(
    workspaceSlug: string,
    handlers: {
      onConnected?: () => void;
      onDisconnected?: () => void;
      onSnapshot: ServerToClientEvents['presence:snapshot'];
      onDelta: ServerToClientEvents['presence:delta'];
      onMemberUpdated: ServerToClientEvents['presence:member_updated'];
      onMemberLeft: ServerToClientEvents['presence:member_left'];
      onKnocked: ServerToClientEvents['interaction:knocked'];
      onKnockResolved: ServerToClientEvents['interaction:knock_resolved'];
      onShoulderTap: ServerToClientEvents['interaction:shoulder_tap'];
      onEmoji: ServerToClientEvents['interaction:emoji'];
    },
    roomId?: string
  ): boolean {
    if (!WS_URL) return false;
    const token = getStoredAuthToken();
    if (!token) return false;

    this.disconnect();
    const socket: IdamSocket = io(WS_URL, {
      auth: { token },
      transports: ['websocket'],
      autoConnect: true,
    });

    socket.on('connect', () => {
      socket.emit('workspace:join', { workspaceSlug, roomId });
      handlers.onConnected?.();
    });
    socket.on('disconnect', () => handlers.onDisconnected?.());
    socket.on('presence:snapshot', handlers.onSnapshot);
    socket.on('presence:delta', handlers.onDelta);
    socket.on('presence:member_updated', handlers.onMemberUpdated);
    socket.on('presence:member_left', handlers.onMemberLeft);
    socket.on('interaction:knocked', handlers.onKnocked);
    socket.on('interaction:knock_resolved', handlers.onKnockResolved);
    socket.on('interaction:shoulder_tap', handlers.onShoulderTap);
    socket.on('interaction:emoji', handlers.onEmoji);

    this.socket = socket;
    setActiveSocketClient(this);
    return true;
  }

  public emitMove(x: number, y: number, vx: number, vy: number): void {
    if (!this.socket?.connected) return;
    const now = performance.now();
    if (now - this.lastMoveSentAt < 50) return; // 20Hz cap
    this.lastMoveSentAt = now;
    this.seq += 1;
    this.socket.emit('avatar:move', { x, y, vx, vy, seq: this.seq });
  }

  public emitState(deskState: DeskState, activityPointer?: string): void {
    this.socket?.emit('avatar:state', { deskState, activityPointer });
  }

  public emitMedia(isMuted: boolean, isCameraOn: boolean, isScreenSharing: boolean): void {
    this.socket?.emit('avatar:media', { isMuted, isCameraOn, isScreenSharing });
  }

  public emitKnock(targetUserId: string): void {
    this.socket?.emit('interaction:knock', { targetUserId });
  }

  public emitKnockReply(knockId: string, action: 'ACCEPT' | 'FIVE_MINS'): void {
    this.socket?.emit('interaction:knock_reply', { knockId, action });
  }

  public emitShoulderTapStart(targetUserId: string): void {
    this.socket?.emit('interaction:shoulder_tap_start', { targetUserId });
  }

  public emitShoulderTapEnd(targetUserId: string): void {
    this.socket?.emit('interaction:shoulder_tap_end', { targetUserId });
  }

  public emitEmoji(emoji: string, x: number, y: number): void {
    this.socket?.emit('interaction:emoji', { emoji, x, y });
  }

  public disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    if (activeClient === this) {
      activeClient = null;
    }
  }
}
