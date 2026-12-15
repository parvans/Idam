'use client';

import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Compass, Users, Lock } from 'lucide-react';
import {
  DESK_STATE_META,
  SANDBOX_MINI_LAYOUT,
  computeHuddleClusters,
  computeMemberAudioState,
  detectZone,
  resolveWallCollisions,
  type Point,
  type PresenceMember,
} from '@hearth/shared';
import { SpatialAudioClient } from '@/audio/SpatialAudioClient';

interface SandboxPeer extends PresenceMember {
  synthFreq: number;
}

const INITIAL_SANDBOX_PEERS: SandboxPeer[] = [
  {
    id: 'sb-leo',
    name: 'Leo',
    initials: 'LR',
    title: 'Design Lead',
    role: 'OWNER',
    avatarColor: '#d97706',
    x: 385,
    y: 235,
    vx: 0,
    vy: 0,
    deskState: 'PAIRING',
    activityPointer: 'On Huddle Mat',
    currentZoneId: 'sb-mat',
    currentRoomId: null,
    huddleId: null,
    isMuted: false,
    isCameraOn: false,
    isScreenSharing: false,
    isSpeaking: true,
    audioLevel: 0.7,
    trinkets: ['matcha'],
    synthFreq: 261.63, // C4
    isBot: true,
  },
  {
    id: 'sb-maya',
    name: 'Maya',
    initials: 'MC',
    title: 'Systems Eng',
    role: 'MEMBER',
    avatarColor: '#e11d48',
    x: 138,
    y: 385,
    vx: 0,
    vy: 0,
    deskState: 'HEADPHONES_ON',
    activityPointer: 'Deep Focus',
    currentZoneId: 'sb-open',
    currentRoomId: null,
    huddleId: null,
    isMuted: true,
    isCameraOn: false,
    isScreenSharing: false,
    isSpeaking: false,
    audioLevel: 0,
    trinkets: ['bonsai'],
    synthFreq: 196.0, // G3
    isBot: true,
  },
  {
    id: 'sb-sam',
    name: 'Sam',
    initials: 'SO',
    title: 'Frontend Arch',
    role: 'MEMBER',
    avatarColor: '#2563eb',
    x: 745,
    y: 240,
    vx: 0,
    vy: 0,
    deskState: 'OPEN_DOOR',
    activityPointer: 'Inside Glass Room',
    currentZoneId: 'sb-room',
    currentRoomId: 'sb-room',
    huddleId: null,
    isMuted: false,
    isCameraOn: false,
    isScreenSharing: false,
    isSpeaking: true,
    audioLevel: 0.65,
    trinkets: [],
    synthFreq: 329.63, // E4
    isBot: true,
  },
];

export function HeroSandbox() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<SpatialAudioClient | null>(null);

  const playerRef = useRef<PresenceMember>({
    id: 'visitor',
    name: 'You',
    initials: 'YOU',
    title: 'Visitor',
    role: 'MEMBER',
    avatarColor: '#e0643b',
    x: 210,
    y: 225,
    vx: 0,
    vy: 0,
    deskState: 'OPEN_DOOR',
    activityPointer: 'Walk around to test audio',
    currentZoneId: 'sb-open',
    currentRoomId: null,
    huddleId: null,
    isMuted: false,
    isCameraOn: false,
    isScreenSharing: false,
    isSpeaking: false,
    audioLevel: 0,
    trinkets: [],
  });

  const targetRef = useRef<Point | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const isDraggingRef = useRef(false);

  const [audioEnabled, setAudioEnabled] = useState(false);
  const [zoneLabel, setZoneLabel] = useState('Open Studio');
  const [activeHuddle, setActiveHuddle] = useState(false);
  const [peerAudios, setPeerAudios] = useState<
    Array<{ id: string; name: string; gain: number; reason: string }>
  >([]);

  const toggleAudioDemo = () => {
    if (!audioRef.current) {
      audioRef.current = new SpatialAudioClient();
    }
    const next = !audioEnabled;
    audioRef.current.setEnabled(next);
    if (next) {
      INITIAL_SANDBOX_PEERS.forEach((peer) => {
        if (!peer.isMuted) {
          audioRef.current?.ensureSimulatedPeerVoice(peer.id, peer.synthFreq);
        }
      });
    }
    setAudioEnabled(next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keysRef.current.add(k);
        targetRef.current = null;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      audioRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let uiSyncAccum = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const player = playerRef.current;
      const speed = 225;
      let moveX = 0;
      let moveY = 0;

      const keys = keysRef.current;
      if (keys.has('w') || keys.has('arrowup')) moveY -= 1;
      if (keys.has('s') || keys.has('arrowdown')) moveY += 1;
      if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
      if (keys.has('d') || keys.has('arrowright')) moveX += 1;

      if (moveX !== 0 || moveY !== 0) {
        const len = Math.hypot(moveX, moveY);
        moveX = (moveX / len) * speed * dt;
        moveY = (moveY / len) * speed * dt;
      } else if (targetRef.current) {
        const dx = targetRef.current.x - player.x;
        const dy = targetRef.current.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 4) {
          targetRef.current = null;
        } else {
          const step = Math.min(dist, speed * dt);
          moveX = (dx / dist) * step;
          moveY = (dy / dist) * step;
        }
      }

      if (moveX !== 0 || moveY !== 0) {
        const resolved = resolveWallCollisions(
          { x: player.x + moveX, y: player.y + moveY },
          20,
          SANDBOX_MINI_LAYOUT.walls,
          SANDBOX_MINI_LAYOUT.worldWidth,
          SANDBOX_MINI_LAYOUT.worldHeight
        );
        player.x = resolved.x;
        player.y = resolved.y;
      }

      const zone = detectZone(player, SANDBOX_MINI_LAYOUT.zones);
      player.currentZoneId = zone?.id ?? 'sb-open';
      player.currentRoomId = zone?.type === 'MEETING_ROOM' ? zone.id : null;

      const allMembers = [player, ...INITIAL_SANDBOX_PEERS];
      const huddles = computeHuddleClusters(
        allMembers,
        SANDBOX_MINI_LAYOUT.zones,
        SANDBOX_MINI_LAYOUT.huddleMergeRadius
      );
      const myHuddle = huddles.find((h) => h.memberIds.includes(player.id)) ?? null;
      player.huddleId = myHuddle?.id ?? null;

      const audioSnapshots = INITIAL_SANDBOX_PEERS.map((peer) => {
        const peerWithHuddle = {
          ...peer,
          huddleId: huddles.find((h) => h.memberIds.includes(peer.id))?.id ?? null,
        };
        const state = computeMemberAudioState(player, peerWithHuddle, SANDBOX_MINI_LAYOUT);
        const effectiveGain = peer.isMuted ? 0 : state.gain;
        audioRef.current?.updatePeerSpatial(peer.id, effectiveGain, state.pan);
        return {
          id: peer.id,
          name: peer.name,
          gain: effectiveGain,
          reason: state.reason,
        };
      });

      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.12) {
        uiSyncAccum = 0;
        setZoneLabel(
          zone?.type === 'MEETING_ROOM'
            ? `${zone.name} (Audio Isolated)`
            : zone?.name ?? 'Open Studio'
        );
        setActiveHuddle(Boolean(myHuddle));
        setPeerAudios(audioSnapshots);
      }

      drawSandbox(canvasRef.current, player, INITIAL_SANDBOX_PEERS, huddles, targetRef.current, now);
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toWorldPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 200, y: 200 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * SANDBOX_MINI_LAYOUT.worldWidth,
      y: ((e.clientY - rect.top) / rect.height) * SANDBOX_MINI_LAYOUT.worldHeight,
    };
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-hearth-stone bg-white shadow-dock">
      {/* Top interactive status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hearth-stone/70 bg-hearth-cream/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-hearth-ink shadow-sm">
            {zoneLabel.includes('Isolated') ? (
              <Lock className="h-3.5 w-3.5 text-hearth-amber" />
            ) : (
              <Compass className="h-3.5 w-3.5 text-hearth-ember" />
            )}
            {zoneLabel}
          </span>
          {activeHuddle && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-hearth-sage/15 px-3 py-1 text-xs font-semibold text-hearth-sage">
              <Users className="h-3.5 w-3.5" />
              Ephemeral Huddle Active
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={toggleAudioDemo}
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
            audioEnabled
              ? 'bg-hearth-sage text-white shadow-sm'
              : 'bg-hearth-ember text-white shadow-sm hover:opacity-95'
          }`}
        >
          {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          {audioEnabled ? 'Spatial Sound ON' : 'Enable Spatial Sound Demo'}
        </button>
      </div>

      {/* 60fps HTML5 Canvas */}
      <div className="relative bg-[#f7f1e7]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            const p = toWorldPoint(e);
            const distToPlayer = Math.hypot(p.x - playerRef.current.x, p.y - playerRef.current.y);
            if (distToPlayer <= 28) {
              isDraggingRef.current = true;
              targetRef.current = null;
            } else {
              targetRef.current = p;
            }
          }}
          onPointerMove={(e) => {
            if (!isDraggingRef.current) return;
            const p = toWorldPoint(e);
            const resolved = resolveWallCollisions(
              p,
              20,
              SANDBOX_MINI_LAYOUT.walls,
              SANDBOX_MINI_LAYOUT.worldWidth,
              SANDBOX_MINI_LAYOUT.worldHeight
            );
            playerRef.current.x = resolved.x;
            playerRef.current.y = resolved.y;
          }}
          onPointerUp={() => {
            isDraggingRef.current = false;
          }}
          onPointerLeave={() => {
            isDraggingRef.current = false;
          }}
          className="aspect-[920/480] w-full cursor-pointer touch-none select-none"
        />
      </div>

      {/* Live spatial telemetry footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hearth-stone/70 bg-white px-4 py-2.5 text-xs">
        <p className="text-hearth-bark/80">
          <span className="font-semibold text-hearth-ink">Try it:</span> Click anywhere, drag your
          avatar, or press <kbd className="rounded bg-hearth-sand px-1.5 py-0.5 font-mono">WASD</kbd>{' '}
          / Arrow keys. Walk onto the Huddle Mat or enter the Glass Room!
        </p>

        <div className="flex items-center gap-3">
          {peerAudios.map((p) => (
            <div key={p.id} className="flex items-center gap-1.5 font-mono text-[11px]">
              <span className="font-semibold text-hearth-ink">{p.name}:</span>
              <span
                className={
                  p.gain > 0 ? 'font-semibold text-hearth-sage' : 'text-hearth-bark/50'
                }
              >
                {p.reason === 'ISOLATED' ? 'Isolated' : `${Math.round(p.gain * 100)}%`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function drawSandbox(
  canvas: HTMLCanvasElement | null,
  player: PresenceMember,
  peers: SandboxPeer[],
  huddles: ReturnType<typeof computeHuddleClusters>,
  target: Point | null,
  now: number
) {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const { worldWidth, worldHeight } = SANDBOX_MINI_LAYOUT;

  if (canvas.width !== worldWidth * dpr || canvas.height !== worldHeight * dpr) {
    canvas.width = worldWidth * dpr;
    canvas.height = worldHeight * dpr;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Layer 0: Warm studio floor & subtle grid
  ctx.fillStyle = '#faf5ec';
  ctx.fillRect(0, 0, worldWidth, worldHeight);

  ctx.strokeStyle = 'rgba(130, 106, 82, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < worldWidth; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, worldHeight);
    ctx.stroke();
  }
  for (let gy = 0; gy < worldHeight; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(worldWidth, gy);
    ctx.stroke();
  }

  // Zones (Huddle Mat & Glass Room)
  for (const zone of SANDBOX_MINI_LAYOUT.zones) {
    if (zone.type === 'HUDDLE_MAT') {
      ctx.fillStyle = 'rgba(253, 230, 138, 0.45)';
      roundRect(ctx, zone.x, zone.y, zone.width, zone.height, 24);
      ctx.fill();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#92400e';
      ctx.font = '600 12px sans-serif';
      ctx.fillText('HUDDLE MAT', zone.x + 16, zone.y + 24);
    } else if (zone.type === 'MEETING_ROOM') {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.48)';
      roundRect(ctx, zone.x, zone.y, zone.width, zone.height, 14);
      ctx.fill();
      ctx.fillStyle = '#1e40af';
      ctx.font = '600 12px sans-serif';
      ctx.fillText('GLASS ROOM (AUDIO ISOLATED)', zone.x + 18, zone.y + 30);
    }
  }

  // Desks
  for (const desk of SANDBOX_MINI_LAYOUT.desks) {
    ctx.fillStyle = '#e7d7c1';
    roundRect(ctx, desk.x, desk.y, desk.width, desk.height, 12);
    ctx.fill();
    ctx.strokeStyle = '#c9b396';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#5c4636';
    ctx.font = '600 11px sans-serif';
    ctx.fillText(`${desk.ownerName}'s Desk`, desk.x + 12, desk.y + 30);
  }

  // Plants
  for (const plant of SANDBOX_MINI_LAYOUT.plants) {
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.arc(plant.x, plant.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(plant.x, plant.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Layer 1: Walls
  for (const wall of SANDBOX_MINI_LAYOUT.walls) {
    ctx.fillStyle = wall.kind === 'GLASS' ? 'rgba(59, 130, 246, 0.35)' : '#3d2f24';
    roundRect(ctx, wall.x, wall.y, wall.width, wall.height, 4);
    ctx.fill();
  }

  // Layer 2: Player proximity ring & Huddle Bubbles
  ctx.strokeStyle = 'rgba(224, 100, 59, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, SANDBOX_MINI_LAYOUT.audioRadiusMax, 0, Math.PI * 2);
  ctx.stroke();

  for (const huddle of huddles) {
    const pulse = Math.sin(now / 350) * 3;
    ctx.fillStyle = 'rgba(59, 140, 110, 0.12)';
    ctx.strokeStyle = 'rgba(59, 140, 110, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(huddle.center.x, huddle.center.y, huddle.radius + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Click-to-move destination marker
  if (target) {
    ctx.strokeStyle = 'rgba(224, 100, 59, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(target.x, target.y, 8 + Math.sin(now / 120) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Layer 3: Avatars
  [...peers, player].forEach((member) => {
    const isMe = member.id === player.id;
    const meta = DESK_STATE_META[member.deskState];

    if (member.isSpeaking) {
      const ring = 24 + Math.sin(now / 150) * 3;
      ctx.strokeStyle = 'rgba(59, 140, 110, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(member.x, member.y, ring, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = member.avatarColor;
    ctx.beginPath();
    ctx.arc(member.x, member.y, 19, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isMe ? '#221a14' : '#ffffff';
    ctx.lineWidth = isMe ? 3 : 2;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(member.initials, member.x, member.y);

    // Desk State indicator dot
    ctx.fillStyle = meta.color;
    ctx.beginPath();
    ctx.arc(member.x + 14, member.y - 14, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Name & activity pointer pill
    ctx.fillStyle = '#221a14';
    ctx.font = '600 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(member.name, member.x, member.y + 24);

    if (member.activityPointer) {
      ctx.fillStyle = 'rgba(61, 47, 36, 0.72)';
      ctx.font = '500 10px sans-serif';
      ctx.fillText(member.activityPointer, member.x, member.y + 39);
    }
  });

  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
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
