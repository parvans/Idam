import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import {
  computeHuddleClusters,
  detectZone,
  resolveWallCollisions,
  type AnnotationCursor,
  type AnnotationStroke,
  type ClientToServerEvents,
  type DeskState,
  type KnockEvent,
  type PresenceMember,
  type ServerToClientEvents,
  type StickyPointer,
} from '@idam/shared';
import { verifyIdamToken, type IdamJwtPayload } from '../common/jwt';
import { DataStoreService } from '../storage/data-store.service';

interface SocketSession {
  user: IdamJwtPayload;
  workspaceSlug: string;
}

const MAX_SHOULDER_TAP_MS = 15000;

@WebSocketGateway({
  cors: { origin: '*' },
  destroyUpgrade: false,
})
@Injectable()
export class PresenceGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  @WebSocketServer()
  public server!: Server<ClientToServerEvents, ServerToClientEvents>;

  private sessions = new Map<string, SocketSession>();
  private workspacePresence = new Map<string, Map<string, PresenceMember>>();
  private pendingKnocks = new Map<string, KnockEvent>();
  private shoulderTapTimers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(@Inject(DataStoreService) private readonly store: DataStoreService) {}

  onModuleDestroy() {
    for (const timer of this.shoulderTapTimers.values()) {
      clearTimeout(timer);
    }
    this.shoulderTapTimers.clear();
  }

  async handleConnection(client: Socket) {
    const rawAuth =
      (client.handshake.auth?.token as string | undefined) ||
      client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!rawAuth) {
      client.disconnect(true);
      return;
    }

    const payload = verifyIdamToken(rawAuth);
    if (!payload) {
      client.disconnect(true);
      return;
    }

    this.sessions.set(client.id, {
      user: payload,
      workspaceSlug: payload.workspaceSlug,
    });
    await client.join(`user:${payload.sub}`);
  }

  async handleDisconnect(client: Socket) {
    const session = this.sessions.get(client.id);
    this.sessions.delete(client.id);
    if (!session) return;

    const { user, workspaceSlug } = session;
    // Clear any active 15s shoulder tap timer owned by this user
    const timer = this.shoulderTapTimers.get(user.sub);
    if (timer) {
      clearTimeout(timer);
      this.shoulderTapTimers.delete(user.sub);
    }

    const membersMap = this.workspacePresence.get(workspaceSlug);
    if (!membersMap) return;

    membersMap.delete(user.sub);
    const snapshot = await this.store.getWorkspaceSnapshot(workspaceSlug);
    this.recomputeAndBroadcastHuddles(workspaceSlug, snapshot.layout.zones, snapshot.layout.huddleMergeRadius);
    this.server
      .to(`ws:${workspaceSlug}:floor`)
      .emit('presence:member_left', { userId: user.sub });
  }

  @SubscribeMessage('workspace:join')
  async handleJoinWorkspace(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { workspaceSlug: string; roomId?: string }
  ) {
    const session = this.sessions.get(client.id);
    if (!session) return;

    const { user } = session;
    const slug = payload.workspaceSlug || user.workspaceSlug;

    // Strict Guest isolation: guests join only their authorized room
    if (user.role === 'GUEST') {
      if (slug !== user.workspaceSlug || !user.allowedRoomId) {
        client.disconnect(true);
        return;
      }
      await client.join(`ws:${slug}:room:${user.allowedRoomId}`);
      client.emit('presence:snapshot', { members: [] });
      return;
    }

    session.workspaceSlug = slug;
    await client.join(`ws:${slug}:floor`);
    if (payload.roomId) {
      await client.join(`ws:${slug}:room:${payload.roomId}`);
    }

    const wsData = await this.store.getWorkspaceSnapshot(slug);
    const membersMap = this.getOrCreateWorkspaceMap(slug);

    const initials =
      user.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase() ?? '')
        .join('') || 'ID';

    const existing = membersMap.get(user.sub);
    const member: PresenceMember = existing ?? {
      id: user.sub,
      name: user.name,
      initials,
      title: 'Studio Member',
      role: user.role,
      avatarColor: '#e0643b',
      x: 980,
      y: 310,
      vx: 0,
      vy: 0,
      deskState: 'OPEN_DOOR',
      activityPointer: 'Online in studio',
      currentZoneId: payload.roomId ?? 'zone-open-floor',
      currentRoomId: payload.roomId ?? null,
      huddleId: null,
      isMuted: true, // Privacy by default
      isCameraOn: false,
      isScreenSharing: false,
      isSpeaking: false,
      audioLevel: 0,
      trinkets: ['lamp'],
    };

    membersMap.set(user.sub, member);
    this.recomputeAndBroadcastHuddles(
      slug,
      wsData.layout.zones,
      wsData.layout.huddleMergeRadius
    );

    client.emit('presence:snapshot', {
      members: Array.from(membersMap.values()),
    });
    client
      .to(`ws:${slug}:floor`)
      .emit('presence:member_updated', { member });
  }

  @SubscribeMessage('avatar:move')
  async handleAvatarMove(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { x: number; y: number; vx: number; vy: number; seq: number }
  ) {
    const session = this.sessions.get(client.id);
    if (!session || session.user.role === 'GUEST') return;

    const { user, workspaceSlug } = session;
    const membersMap = this.workspacePresence.get(workspaceSlug);
    const member = membersMap?.get(user.sub);
    if (!membersMap || !member) return;

    const wsData = await this.store.getWorkspaceSnapshot(workspaceSlug);
    const resolved = resolveWallCollisions(
      { x: payload.x, y: payload.y },
      21,
      wsData.layout.walls,
      wsData.layout.worldWidth,
      wsData.layout.worldHeight
    );
    const zone = detectZone(resolved, wsData.layout.zones);

    member.x = resolved.x;
    member.y = resolved.y;
    member.vx = payload.vx;
    member.vy = payload.vy;
    member.currentZoneId = zone?.id ?? 'zone-open-floor';
    member.currentRoomId = zone?.type === 'MEETING_ROOM' ? zone.id : null;

    this.recomputeAndBroadcastHuddles(
      workspaceSlug,
      wsData.layout.zones,
      wsData.layout.huddleMergeRadius
    );

    this.server.to(`ws:${workspaceSlug}:floor`).emit('presence:delta', {
      deltas: [
        {
          id: member.id,
          x: member.x,
          y: member.y,
          vx: member.vx,
          vy: member.vy,
          currentZoneId: member.currentZoneId,
          currentRoomId: member.currentRoomId,
          huddleId: member.huddleId,
        },
      ],
    });
  }

  @SubscribeMessage('avatar:state')
  async handleAvatarState(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { deskState: DeskState; activityPointer?: string }
  ) {
    const session = this.sessions.get(client.id);
    if (!session || session.user.role === 'GUEST') return;

    const membersMap = this.workspacePresence.get(session.workspaceSlug);
    const member = membersMap?.get(session.user.sub);
    if (!member) return;

    member.deskState = payload.deskState;
    if (payload.activityPointer !== undefined) {
      member.activityPointer = payload.activityPointer;
    }

    const wsData = await this.store.getWorkspaceSnapshot(session.workspaceSlug);
    this.recomputeAndBroadcastHuddles(
      session.workspaceSlug,
      wsData.layout.zones,
      wsData.layout.huddleMergeRadius
    );
    this.server
      .to(`ws:${session.workspaceSlug}:floor`)
      .emit('presence:member_updated', { member });
  }

  @SubscribeMessage('avatar:media')
  handleAvatarMedia(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { isMuted: boolean; isCameraOn: boolean; isScreenSharing: boolean }
  ) {
    const session = this.sessions.get(client.id);
    if (!session) return;
    const membersMap = this.workspacePresence.get(session.workspaceSlug);
    const member = membersMap?.get(session.user.sub);
    if (!member) return;

    member.isMuted = payload.isMuted;
    member.isCameraOn = payload.isCameraOn;
    member.isScreenSharing = payload.isScreenSharing;
    this.server
      .to(`ws:${session.workspaceSlug}:floor`)
      .emit('presence:member_updated', { member });
  }

  @SubscribeMessage('interaction:knock')
  handleKnock(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { targetUserId: string }
  ) {
    const session = this.sessions.get(client.id);
    if (!session || session.user.role === 'GUEST') return;

    const membersMap = this.workspacePresence.get(session.workspaceSlug);
    const sender = membersMap?.get(session.user.sub);

    const knock: KnockEvent = {
      id: `knock-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromUserId: session.user.sub,
      fromUserName: session.user.name,
      fromAvatarColor: sender?.avatarColor ?? '#e0643b',
      toUserId: payload.targetUserId,
      createdAt: Date.now(),
      status: 'PENDING',
    };
    this.pendingKnocks.set(knock.id, knock);
    this.server.to(`user:${payload.targetUserId}`).emit('interaction:knocked', knock);
  }

  @SubscribeMessage('interaction:knock_reply')
  handleKnockReply(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { knockId: string; action: 'ACCEPT' | 'FIVE_MINS' }
  ) {
    const session = this.sessions.get(client.id);
    if (!session) return;

    const knock = this.pendingKnocks.get(payload.knockId);
    if (!knock || knock.toUserId !== session.user.sub) return;
    this.pendingKnocks.delete(payload.knockId);

    this.server.to(`user:${knock.fromUserId}`).emit('interaction:knock_resolved', {
      knockId: knock.id,
      action: payload.action,
      byUserId: session.user.sub,
    });
  }

  @SubscribeMessage('interaction:shoulder_tap_start')
  handleShoulderTapStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { targetUserId: string }
  ) {
    const session = this.sessions.get(client.id);
    if (!session || session.user.role === 'GUEST') return;

    const membersMap = this.workspacePresence.get(session.workspaceSlug);
    const target = membersMap?.get(payload.targetUserId);
    if (
      target &&
      (target.deskState === 'HEADPHONES_ON' || target.deskState === 'GRABBING_COFFEE')
    ) {
      return;
    }

    const existingTimer = this.shoulderTapTimers.get(session.user.sub);
    if (existingTimer) clearTimeout(existingTimer);

    this.server.to(`user:${payload.targetUserId}`).emit('interaction:shoulder_tap', {
      fromUserId: session.user.sub,
      fromUserName: session.user.name,
      active: true,
    });

    // Server-side 15-second hard cap enforcement
    const timer = setTimeout(() => {
      this.shoulderTapTimers.delete(session.user.sub);
      this.server.to(`user:${payload.targetUserId}`).emit('interaction:shoulder_tap', {
        fromUserId: session.user.sub,
        fromUserName: session.user.name,
        active: false,
      });
    }, MAX_SHOULDER_TAP_MS);

    this.shoulderTapTimers.set(session.user.sub, timer);
  }

  @SubscribeMessage('interaction:shoulder_tap_end')
  handleShoulderTapEnd(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { targetUserId: string }
  ) {
    const session = this.sessions.get(client.id);
    if (!session) return;

    const timer = this.shoulderTapTimers.get(session.user.sub);
    if (timer) {
      clearTimeout(timer);
      this.shoulderTapTimers.delete(session.user.sub);
    }

    this.server.to(`user:${payload.targetUserId}`).emit('interaction:shoulder_tap', {
      fromUserId: session.user.sub,
      fromUserName: session.user.name,
      active: false,
    });
  }

  @SubscribeMessage('interaction:emoji')
  handleEmoji(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { emoji: string; x: number; y: number }
  ) {
    const session = this.sessions.get(client.id);
    if (!session || session.user.role === 'GUEST') return;
    this.server.to(`ws:${session.workspaceSlug}:floor`).emit('interaction:emoji', {
      id: `emoji-${Date.now()}`,
      userId: session.user.sub,
      emoji: payload.emoji,
      x: payload.x,
      y: payload.y,
      createdAt: Date.now(),
    });
  }

  @SubscribeMessage('annotation:cursor')
  handleAnnotationCursor(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: Omit<AnnotationCursor, 'updatedAt'> & { roomId?: string }
  ) {
    const session = this.sessions.get(client.id);
    if (!session) return;
    const roomId = payload.roomId ?? session.user.allowedRoomId ?? 'room-design-studio';
    client
      .to(`ws:${session.workspaceSlug}:room:${roomId}`)
      .emit('annotation:cursor' as never, { ...payload, updatedAt: Date.now() } as never);
  }

  @SubscribeMessage('annotation:stroke')
  handleAnnotationStroke(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: AnnotationStroke & { roomId?: string }
  ) {
    const session = this.sessions.get(client.id);
    if (!session) return;
    const roomId = payload.roomId ?? session.user.allowedRoomId ?? 'room-design-studio';
    client
      .to(`ws:${session.workspaceSlug}:room:${roomId}`)
      .emit('annotation:stroke' as never, payload as never);
  }

  @SubscribeMessage('annotation:sticky')
  handleAnnotationSticky(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: StickyPointer & { roomId?: string }
  ) {
    const session = this.sessions.get(client.id);
    if (!session) return;
    const roomId = payload.roomId ?? session.user.allowedRoomId ?? 'room-design-studio';
    client
      .to(`ws:${session.workspaceSlug}:room:${roomId}`)
      .emit('annotation:sticky' as never, payload as never);
  }

  private getOrCreateWorkspaceMap(slug: string): Map<string, PresenceMember> {
    let map = this.workspacePresence.get(slug);
    if (!map) {
      map = new Map();
      this.workspacePresence.set(slug, map);
    }
    return map;
  }

  private recomputeAndBroadcastHuddles(
    workspaceSlug: string,
    zones: Parameters<typeof computeHuddleClusters>[1],
    mergeRadius: number
  ) {
    const membersMap = this.workspacePresence.get(workspaceSlug);
    if (!membersMap) return;

    const list = Array.from(membersMap.values());
    const huddles = computeHuddleClusters(list, zones, mergeRadius);
    const byMember = new Map<string, { id: string; memberIds: string[] }>();

    for (const h of huddles) {
      for (const id of h.memberIds) {
        byMember.set(id, { id: h.id, memberIds: h.memberIds });
      }
    }

    for (const m of list) {
      const next = byMember.get(m.id);
      const nextId = next?.id ?? null;
      if (m.huddleId !== nextId) {
        m.huddleId = nextId;
        this.server.to(`user:${m.id}`).emit('huddle:updated', {
          huddleId: nextId,
          memberIds: next?.memberIds ?? [],
        });
      }
    }
  }
}
