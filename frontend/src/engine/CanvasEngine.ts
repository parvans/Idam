import {
  DESK_STATE_META,
  DESK_TRINKETS,
  type Desk,
  type EmojiBurst,
  type FloorplanLayout,
  type HuddleBubble,
  type Point,
  type PostItNote,
  type PresenceMember,
} from '@hearth/shared';
import type { WaveRipple } from '@/store/useWorkspaceStore';
import type { Camera } from './Camera';

export interface CanvasRenderSnapshot {
  layout: FloorplanLayout;
  me: PresenceMember;
  peers: PresenceMember[];
  huddles: HuddleBubble[];
  postIts: PostItNote[];
  waves: WaveRipple[];
  emojiBursts: EmojiBurst[];
  walkTarget: Point | null;
  selectedPeerId: string | null;
  shoulderTapTargetId: string | null;
  now: number;
}

const TRINKET_EMOJI = new Map<string, string>(
  DESK_TRINKETS.map((t) => [t.id, t.emoji])
);

export class CanvasEngine {
  public render(
    canvas: HTMLCanvasElement,
    camera: Camera,
    snapshot: CanvasRenderSnapshot
  ): void {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { layout, me, peers, huddles, postIts, waves, emojiBursts, walkTarget, now } =
      snapshot;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Outer ambient backdrop
    ctx.fillStyle = '#efe6d8';
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Apply Camera transform
    ctx.save();
    ctx.translate(rect.width / 2, rect.height / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    // Layer 0: Studio floor & functional zones
    this.drawFloorAndZones(ctx, layout);

    // Layer 1: Walls, desks, trinkets, unread Post-Its, plants
    this.drawDesksAndProps(ctx, layout, me, peers, postIts, now);
    this.drawWalls(ctx, layout);

    // Layer 2: Proximity radius, Huddle Bubbles, walk target
    this.drawSpatialLayers(ctx, layout, me, huddles, walkTarget, now);

    // Layer 3: Teammate & local avatars
    const allMembers = [...peers, me];
    for (const member of allMembers) {
      this.drawAvatar(
        ctx,
        member,
        member.id === me.id,
        member.id === snapshot.selectedPeerId,
        member.id === snapshot.shoulderTapTargetId,
        now
      );
    }

    // Layer 4: Wave ripples & floating emoji bursts
    this.drawEffects(ctx, waves, emojiBursts, now);

    ctx.restore();

    // Screen-space Minimap (bottom-left)
    this.drawMinimap(ctx, rect.width, rect.height, layout, me, peers);

    ctx.restore();
  }

  public hitTestPeer(
    worldPoint: Point,
    peers: PresenceMember[]
  ): PresenceMember | null {
    for (let i = peers.length - 1; i >= 0; i--) {
      const p = peers[i];
      if (Math.hypot(worldPoint.x - p.x, worldPoint.y - p.y) <= 28) {
        return p;
      }
    }
    return null;
  }

  public hitTestDesk(worldPoint: Point, desks: Desk[]): Desk | null {
    for (const desk of desks) {
      if (
        worldPoint.x >= desk.x &&
        worldPoint.x <= desk.x + desk.width &&
        worldPoint.y >= desk.y &&
        worldPoint.y <= desk.y + desk.height
      ) {
        return desk;
      }
    }
    return null;
  }

  private drawFloorAndZones(
    ctx: CanvasRenderingContext2D,
    layout: FloorplanLayout
  ): void {
    // Studio base
    ctx.fillStyle = '#faf6ef';
    this.roundRect(ctx, 0, 0, layout.worldWidth, layout.worldHeight, 28);
    ctx.fill();
    ctx.strokeStyle = '#d8cbb8';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Subtle architectural grid
    ctx.strokeStyle = 'rgba(130, 106, 82, 0.065)';
    ctx.lineWidth = 1;
    for (let gx = 40; gx < layout.worldWidth; gx += 60) {
      ctx.beginPath();
      ctx.moveTo(gx, 20);
      ctx.lineTo(gx, layout.worldHeight - 20);
      ctx.stroke();
    }
    for (let gy = 40; gy < layout.worldHeight; gy += 60) {
      ctx.beginPath();
      ctx.moveTo(20, gy);
      ctx.lineTo(layout.worldWidth - 20, gy);
      ctx.stroke();
    }

    // Functional zones
    for (const zone of layout.zones) {
      if (zone.type === 'OPEN_FLOOR') continue;

      if (zone.type === 'QUIET_ZONE') {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
        this.roundRect(ctx, zone.x, zone.y, zone.width, zone.height, 26);
        ctx.fill();
        ctx.strokeStyle = 'rgba(75, 134, 180, 0.35)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#1e40af';
        ctx.font = '700 14px sans-serif';
        ctx.fillText(`🎧 ${zone.name} • Lofi & Low Voice`, zone.x + 22, zone.y + 32);
      } else if (zone.type === 'WATERCOOLER') {
        ctx.fillStyle = 'rgba(220, 252, 231, 0.52)';
        this.roundRect(ctx, zone.x, zone.y, zone.width, zone.height, 26);
        ctx.fill();
        ctx.strokeStyle = 'rgba(59, 140, 110, 0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#065f46';
        ctx.font = '700 14px sans-serif';
        ctx.fillText(`☕ ${zone.name} • Coffee Roulette`, zone.x + 22, zone.y + 32);

        // Decorative watercooler & espresso bar island
        ctx.fillStyle = '#d6c3a9';
        this.roundRect(ctx, zone.x + 430, zone.y + 85, 160, 56, 14);
        ctx.fill();
        ctx.fillStyle = '#3d2f24';
        ctx.font = '600 11px sans-serif';
        ctx.fillText('☕ Espresso & Cooler', zone.x + 448, zone.y + 118);
      } else if (zone.type === 'HUDDLE_MAT') {
        ctx.fillStyle = 'rgba(253, 230, 138, 0.48)';
        this.roundRect(ctx, zone.x, zone.y, zone.width, zone.height, 28);
        ctx.fill();
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.4)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#92400e';
        ctx.font = '700 12px sans-serif';
        ctx.fillText(`✨ ${zone.name}`, zone.x + 18, zone.y + 26);
      } else if (zone.type === 'MEETING_ROOM') {
        ctx.fillStyle = zone.accentColor ?? 'rgba(254, 243, 199, 0.5)';
        this.roundRect(ctx, zone.x, zone.y, zone.width, zone.height, 14);
        ctx.fill();

        ctx.fillStyle = '#3d2f24';
        ctx.font = '700 15px sans-serif';
        ctx.fillText(`🔒 ${zone.name}`, zone.x + 28, zone.y + 40);
        ctx.fillStyle = 'rgba(61, 47, 36, 0.65)';
        ctx.font = '500 11px sans-serif';
        ctx.fillText(
          'Walled Room • Audio Isolated • Persistent Whiteboard',
          zone.x + 28,
          zone.y + 58
        );

        // Meeting table centerpiece
        ctx.fillStyle = '#e7d5be';
        this.roundRect(
          ctx,
          zone.x + zone.width / 2 - 120,
          zone.y + zone.height / 2 - 42,
          240,
          84,
          24
        );
        ctx.fill();
        ctx.strokeStyle = '#cab294';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  private drawDesksAndProps(
    ctx: CanvasRenderingContext2D,
    layout: FloorplanLayout,
    me: PresenceMember,
    peers: PresenceMember[],
    postIts: PostItNote[],
    now: number
  ): void {
    const allMembers = [me, ...peers];

    // Potted plants
    for (const plant of layout.plants) {
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.beginPath();
      ctx.arc(plant.x + 3, plant.y + 4, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.arc(plant.x, plant.y, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(plant.x, plant.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Desks
    for (const desk of layout.desks) {
      const owner = allMembers.find((m) => m.id === desk.ownerId);
      const unreadNotes = postIts.filter((n) => n.deskId === desk.id && !n.readAt);

      // Calendar DND Shield aura around desk
      if (owner?.dndShield?.active) {
        const pulse = 3 + Math.sin(now / 420) * 2;
        ctx.fillStyle = 'rgba(240, 162, 75, 0.14)';
        ctx.strokeStyle = 'rgba(224, 100, 59, 0.55)';
        ctx.lineWidth = 2;
        this.roundRect(
          ctx,
          desk.x - 16 - pulse,
          desk.y - 16 - pulse,
          desk.width + 32 + pulse * 2,
          desk.height + 32 + pulse * 2,
          20
        );
        ctx.fill();
        ctx.stroke();
      }

      // Desk shadow & wood slab
      ctx.fillStyle = 'rgba(34, 26, 20, 0.08)';
      this.roundRect(ctx, desk.x + 3, desk.y + 5, desk.width, desk.height, 12);
      ctx.fill();

      ctx.fillStyle = '#e6d3ba';
      this.roundRect(ctx, desk.x, desk.y, desk.width, desk.height, 12);
      ctx.fill();
      ctx.strokeStyle = '#c4ac8d';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Dual-monitor silhouette
      ctx.fillStyle = '#3d2f24';
      this.roundRect(ctx, desk.x + desk.width / 2 - 22, desk.y + 8, 44, 10, 4);
      ctx.fill();

      // Owner label
      ctx.fillStyle = '#3d2f24';
      ctx.font = '600 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        desk.ownerName ?? 'Open Desk',
        desk.x + desk.width / 2,
        desk.y + 38
      );

      // Desk trinkets
      const trinkets = owner?.trinkets ?? desk.trinkets;
      if (trinkets.length > 0) {
        const icons = trinkets
          .slice(0, 3)
          .map((id) => TRINKET_EMOJI.get(id) ?? '✨')
          .join(' ');
        ctx.font = '13px sans-serif';
        ctx.fillText(icons, desk.x + desk.width / 2, desk.y + 56);
      }

      // Unread Post-It badge pinned to top-right corner of desk
      if (unreadNotes.length > 0) {
        ctx.fillStyle = '#fde047';
        this.roundRect(ctx, desk.x + desk.width - 22, desk.y - 8, 26, 22, 5);
        ctx.fill();
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#713f12';
        ctx.font = '700 10px sans-serif';
        ctx.fillText(`📝${unreadNotes.length}`, desk.x + desk.width - 9, desk.y + 7);
      }

      ctx.textAlign = 'left';
    }
  }

  private drawWalls(ctx: CanvasRenderingContext2D, layout: FloorplanLayout): void {
    for (const wall of layout.walls) {
      if (wall.kind === 'GLASS') {
        ctx.fillStyle = 'rgba(75, 134, 180, 0.35)';
        this.roundRect(ctx, wall.x, wall.y, wall.width, wall.height, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(30, 64, 175, 0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#3d2f24';
        this.roundRect(ctx, wall.x, wall.y, wall.width, wall.height, 4);
        ctx.fill();
      }
    }
  }

  private drawSpatialLayers(
    ctx: CanvasRenderingContext2D,
    layout: FloorplanLayout,
    me: PresenceMember,
    huddles: HuddleBubble[],
    walkTarget: Point | null,
    now: number
  ): void {
    // Local user's proximity hearing radius (only on open floor)
    if (!me.currentRoomId) {
      ctx.strokeStyle = 'rgba(224, 100, 59, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(me.x, me.y, layout.audioRadiusMax, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(224, 100, 59, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(me.x, me.y, layout.audioRadiusMin, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Ephemeral Huddle Bubbles
    for (const huddle of huddles) {
      const breathe = Math.sin(now / 360) * 3.5;
      ctx.fillStyle = 'rgba(59, 140, 110, 0.12)';
      ctx.strokeStyle = 'rgba(59, 140, 110, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(huddle.center.x, huddle.center.y, huddle.radius + breathe, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#065f46';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Huddle Bubble (${huddle.memberIds.length})`,
        huddle.center.x,
        huddle.center.y - huddle.radius - 10
      );
      ctx.textAlign = 'left';
    }

    // Walk destination ring
    if (walkTarget) {
      const pulse = 8 + Math.sin(now / 120) * 3;
      ctx.strokeStyle = 'rgba(224, 100, 59, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(walkTarget.x, walkTarget.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawAvatar(
    ctx: CanvasRenderingContext2D,
    member: PresenceMember,
    isMe: boolean,
    isSelected: boolean,
    isTapTarget: boolean,
    now: number
  ): void {
    const meta = DESK_STATE_META[member.deskState];

    // Speaking audio ring
    if (member.isSpeaking && !member.isMuted) {
      const ring = 26 + Math.sin(now / 140) * 3.5;
      ctx.strokeStyle = 'rgba(59, 140, 110, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(member.x, member.y, ring, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Selection or Shoulder Tap target ring
    if (isSelected || isTapTarget) {
      ctx.strokeStyle = isTapTarget ? '#e0643b' : '#2563eb';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(member.x, member.y, 28, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Avatar shadow
    ctx.fillStyle = 'rgba(34, 26, 20, 0.14)';
    ctx.beginPath();
    ctx.arc(member.x, member.y + 3, 21, 0, Math.PI * 2);
    ctx.fill();

    // Avatar circle
    ctx.fillStyle = member.avatarColor;
    ctx.beginPath();
    ctx.arc(member.x, member.y, 21, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isMe ? '#221a14' : '#ffffff';
    ctx.lineWidth = isMe ? 3 : 2.5;
    ctx.stroke();

    // Initials
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(member.initials, member.x, member.y);

    // Desk State indicator dot (top-right)
    ctx.fillStyle = meta.color;
    ctx.beginPath();
    ctx.arc(member.x + 15, member.y - 15, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Muted / Screen sharing badge (bottom-right)
    if (member.isScreenSharing) {
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(member.x + 15, member.y + 15, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 8px sans-serif';
      ctx.fillText('🖥', member.x + 15, member.y + 15);
    } else if (member.isMuted) {
      ctx.fillStyle = '#52525b';
      ctx.beginPath();
      ctx.arc(member.x + 15, member.y + 15, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 8px sans-serif';
      ctx.fillText('✕', member.x + 15, member.y + 15);
    }

    // Name & Live Activity Pointer
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#221a14';
    ctx.font = '700 12px sans-serif';
    ctx.fillText(isMe ? `${member.name} (You)` : member.name, member.x, member.y + 26);

    if (member.activityPointer) {
      ctx.fillStyle = 'rgba(61, 47, 36, 0.78)';
      ctx.font = '500 10px sans-serif';
      ctx.fillText(member.activityPointer, member.x, member.y + 42);
    }

    if (member.spotifyTrack) {
      ctx.fillStyle = '#15803d';
      ctx.font = '600 9.5px sans-serif';
      ctx.fillText(
        `♪ ${member.spotifyTrack.title} — ${member.spotifyTrack.artist}`,
        member.x,
        member.y + 56
      );
    }

    ctx.textAlign = 'left';
  }

  private drawEffects(
    ctx: CanvasRenderingContext2D,
    waves: WaveRipple[],
    emojiBursts: EmojiBurst[],
    now: number
  ): void {
    for (const wave of waves) {
      const age = now - wave.createdAt;
      if (age < 0 || age > 1600) continue;
      const progress = age / 1600;
      ctx.strokeStyle = wave.color;
      ctx.globalAlpha = 1 - progress;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, 24 + progress * 75, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const burst of emojiBursts) {
      const age = now - burst.createdAt;
      if (age < 0 || age > 2000) continue;
      const progress = age / 2000;
      ctx.globalAlpha = 1 - progress;
      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(burst.emoji, burst.x, burst.y - 26 - progress * 55);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
  }

  private drawMinimap(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    layout: FloorplanLayout,
    me: PresenceMember,
    peers: PresenceMember[]
  ): void {
    const mapW = 168;
    const mapH = (layout.worldHeight / layout.worldWidth) * mapW;
    const padX = 18;
    const padY = viewH - mapH - 18;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    this.roundRect(ctx, padX, padY, mapW, mapH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(61, 47, 36, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const sx = mapW / layout.worldWidth;
    const sy = mapH / layout.worldHeight;

    for (const zone of layout.zones) {
      if (zone.type === 'OPEN_FLOOR') continue;
      ctx.fillStyle =
        zone.type === 'MEETING_ROOM'
          ? 'rgba(240, 162, 75, 0.4)'
          : zone.type === 'QUIET_ZONE'
            ? 'rgba(75, 134, 180, 0.35)'
            : 'rgba(59, 140, 110, 0.3)';
      ctx.fillRect(
        padX + zone.x * sx,
        padY + zone.y * sy,
        zone.width * sx,
        zone.height * sy
      );
    }

    for (const p of peers) {
      ctx.fillStyle = p.avatarColor;
      ctx.beginPath();
      ctx.arc(padX + p.x * sx, padY + p.y * sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#e0643b';
    ctx.beginPath();
    ctx.arc(padX + me.x * sx, padY + me.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#221a14';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
