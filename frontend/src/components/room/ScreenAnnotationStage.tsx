'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Eraser,
  MapPin,
  MonitorPlay,
  MonitorUp,
  Sparkles,
  Square,
} from 'lucide-react';
import type {
  AnnotationCursor,
  AnnotationStroke,
  Point,
  StickyPointer,
} from '@idam/shared';
import { LiveKitSpatialBridge } from '@/audio/LiveKitSpatialBridge';

interface ScreenAnnotationStageProps {
  userName: string;
  userColor: string;
  workspaceSlug?: string;
  roomId?: string;
}

type AnnotationTool = 'LASER' | 'STICKY';

const LASER_TTL_MS = 1800;
const STICKY_TTL_MS = 8000;

export function ScreenAnnotationStage({
  userName,
  userColor,
  workspaceSlug = 'idam-hq',
  roomId = 'room-design-studio',
}: ScreenAnnotationStageProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const liveKitRef = useRef<LiveKitSpatialBridge | null>(null);

  const [tool, setTool] = useState<AnnotationTool>('LASER');
  const [liveStreamActive, setLiveStreamActive] = useState(false);
  const [stickyLabel, setStickyLabel] = useState('Check this spacing');
  const [screenError, setScreenError] = useState<string | null>(null);

  const strokesRef = useRef<AnnotationStroke[]>([]);
  const activeStrokeRef = useRef<AnnotationStroke | null>(null);
  const stickiesRef = useRef<StickyPointer[]>([]);
  const remoteCursorsRef = useRef<AnnotationCursor[]>([
    {
      userId: 'bot-leo',
      name: 'Leo Rivera',
      color: '#d97706',
      nx: 0.34,
      ny: 0.42,
      updatedAt: Date.now(),
    },
    {
      userId: 'bot-maya',
      name: 'Maya Chen',
      color: '#e11d48',
      nx: 0.66,
      ny: 0.58,
      updatedAt: Date.now(),
    },
  ]);

  const stopScreenShare = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setLiveStreamActive(false);
  };

  const startRealScreenShare = async () => {
    setScreenError(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setScreenError('Screen capture unavailable in this browser; using interactive demo stream.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopScreenShare();
      });
      setLiveStreamActive(true);
    } catch {
      setScreenError('Screen share cancelled — interactive demo stream remains active.');
    }
  };

  useEffect(() => {
    const lk = new LiveKitSpatialBridge(null, {
      onRemoteScreenTrack: (_participantId, track) => {
        if (track && videoRef.current) {
          track.attach(videoRef.current);
          setLiveStreamActive(true);
        } else if (!track && !streamRef.current) {
          setLiveStreamActive(false);
        }
      },
      onAnnotationData: (msg) => {
        if (msg.kind === 'CURSOR') {
          const others = remoteCursorsRef.current.filter(
            (c) => c.userId !== msg.cursor.userId
          );
          remoteCursorsRef.current = [...others, msg.cursor];
        } else if (msg.kind === 'STROKE') {
          strokesRef.current.push(msg.stroke);
        } else if (msg.kind === 'STICKY') {
          stickiesRef.current.push(msg.sticky);
        } else if (msg.kind === 'CLEAR') {
          strokesRef.current = [];
          stickiesRef.current = [];
        }
      },
    });
    liveKitRef.current = lk;
    void lk.connect(workspaceSlug, roomId);

    return () => {
      lk.disconnect();
      liveKitRef.current = null;
      stopScreenShare();
    };
  }, [workspaceSlug, roomId]);

  // 60fps overlay render loop: fading laser strokes, sticky pointers, and named cursors
  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now();

    const frame = (perfNow: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(rect.width * dpr);
        const targetH = Math.round(rect.height * dpr);
        if (targetW > 0 && targetH > 0) {
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const now = Date.now();
            const t = (perfNow - startTime) / 1000;

            ctx.save();
            ctx.scale(dpr, dpr);
            ctx.clearRect(0, 0, rect.width, rect.height);

            // Prune expired fading laser strokes & sticky pointers
            strokesRef.current = strokesRef.current.filter(
              (s) => now - s.createdAt < LASER_TTL_MS
            );
            stickiesRef.current = stickiesRef.current.filter(
              (s) => now - s.createdAt < STICKY_TTL_MS
            );

            const allStrokes = activeStrokeRef.current
              ? [...strokesRef.current, activeStrokeRef.current]
              : strokesRef.current;

            for (const stroke of allStrokes) {
              if (stroke.points.length < 2) continue;
              const age = now - stroke.createdAt;
              const alpha =
                stroke === activeStrokeRef.current
                  ? 0.95
                  : Math.max(0, 1 - age / LASER_TTL_MS);

              ctx.save();
              ctx.globalAlpha = alpha;
              ctx.strokeStyle = stroke.color;
              ctx.lineWidth = 4;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.shadowColor = stroke.color;
              ctx.shadowBlur = 8;

              ctx.beginPath();
              stroke.points.forEach((pt, idx) => {
                const px = pt.x * rect.width;
                const py = pt.y * rect.height;
                if (idx === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              });
              ctx.stroke();
              ctx.restore();
            }

            // Ephemeral Sticky Pointers
            for (const pin of stickiesRef.current) {
              const px = pin.nx * rect.width;
              const py = pin.ny * rect.height;
              const remaining = Math.ceil((STICKY_TTL_MS - (now - pin.createdAt)) / 1000);

              ctx.save();
              ctx.fillStyle = pin.color;
              ctx.beginPath();
              ctx.arc(px, py, 8, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              ctx.stroke();

              const badgeText = `${pin.userName}: ${pin.label} (${remaining}s)`;
              ctx.font = '600 11px sans-serif';
              const textW = ctx.measureText(badgeText).width;
              ctx.fillStyle = '#221a14';
              roundRect(ctx, px + 12, py - 14, textW + 16, 24, 8);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.textBaseline = 'middle';
              ctx.fillText(badgeText, px + 20, py - 2);
              ctx.restore();
            }

            // Simulated live named teammate cursors over shared screen
            remoteCursorsRef.current = remoteCursorsRef.current.map((c, idx) => ({
              ...c,
              nx: 0.25 + 0.5 * (0.5 + 0.45 * Math.sin(t * (0.55 + idx * 0.2) + idx * 2)),
              ny: 0.22 + 0.55 * (0.5 + 0.45 * Math.cos(t * (0.45 + idx * 0.25) + idx)),
              updatedAt: now,
            }));

            for (const cursor of remoteCursorsRef.current) {
              const cx = cursor.nx * rect.width;
              const cy = cursor.ny * rect.height;

              ctx.save();
              ctx.fillStyle = cursor.color;
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(cx + 14, cy + 8);
              ctx.lineTo(cx + 6, cy + 10);
              ctx.lineTo(cx + 3, cy + 17);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.5;
              ctx.stroke();

              ctx.font = '700 11px sans-serif';
              const tw = ctx.measureText(cursor.name).width;
              ctx.fillStyle = cursor.color;
              roundRect(ctx, cx + 14, cy + 12, tw + 12, 20, 6);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.textBaseline = 'middle';
              ctx.fillText(cursor.name, cx + 20, cy + 22);
              ctx.restore();
            }

            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toNormalized = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Annotation Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-idam-stone bg-white px-4 py-2.5 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTool('LASER')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              tool === 'LASER'
                ? 'bg-idam-ember text-white'
                : 'bg-idam-cream text-idam-bark hover:bg-idam-sand'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Fading Laser (1.8s)
          </button>

          <button
            type="button"
            onClick={() => setTool('STICKY')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              tool === 'STICKY'
                ? 'bg-idam-ink text-white'
                : 'bg-idam-cream text-idam-bark hover:bg-idam-sand'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            Sticky Pointer (8s)
          </button>

          {tool === 'STICKY' && (
            <input
              type="text"
              maxLength={32}
              value={stickyLabel}
              onChange={(e) => setStickyLabel(e.target.value)}
              placeholder="Pointer note..."
              className="w-40 rounded-xl border border-idam-stone px-2.5 py-1 text-xs text-idam-ink focus:border-idam-ember focus:outline-none"
            />
          )}

          <button
            type="button"
            onClick={() => {
              strokesRef.current = [];
              stickiesRef.current = [];
              liveKitRef.current?.sendAnnotation({ kind: 'CLEAR' });
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-idam-stone px-2.5 py-1.5 text-xs font-semibold text-idam-bark hover:bg-idam-cream"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>

        <div className="flex items-center gap-2">
          {liveStreamActive ? (
            <button
              type="button"
              onClick={stopScreenShare}
              className="inline-flex items-center gap-1.5 rounded-xl bg-idam-rose px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Square className="h-3.5 w-3.5" />
              Stop Screen Share
            </button>
          ) : (
            <button
              type="button"
              onClick={startRealScreenShare}
              className="inline-flex items-center gap-1.5 rounded-xl bg-idam-sky px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
            >
              <MonitorUp className="h-3.5 w-3.5" />
              Share Your Screen
            </button>
          )}
        </div>
      </div>

      {screenError && (
        <p className="rounded-xl bg-idam-amber/15 px-3 py-1.5 text-xs font-medium text-idam-bark">
          {screenError}
        </p>
      )}

      {/* Video Stream + Synchronized Normalized Canvas Overlay */}
      <div className="relative flex-1 overflow-hidden rounded-2xl border border-idam-stone bg-[#1a1613] shadow-dock">
        {liveStreamActive ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-contain"
          />
        ) : (
          /* Interactive Simulated Code/Design Stream for immediate UI testing */
          <div className="flex h-full w-full flex-col justify-between p-6 text-white/90">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <MonitorPlay className="h-4 w-4 text-idam-amber" />
                <span>Demo Screen Stream — spatial-audio.ts &amp; Q3 Prototype</span>
              </div>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                Multi-Cursor Sync Active (3 participants)
              </span>
            </div>

            <div className="my-4 grid flex-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-amber-100/90">
                <p className="mb-2 text-[11px] text-white/45">
                  {'// packages/shared/src/spatial.ts'}
                </p>
                <p>export function computeSpatialGain(dist, rMin, rMax) &#123;</p>
                <p className="pl-4">if (dist &lt;= rMin) return 1;</p>
                <p className="pl-4">if (dist &gt;= rMax) return 0;</p>
                <p className="pl-4 text-emerald-300">
                  const n = 1 - (dist - rMin) / (rMax - rMin);
                </p>
                <p className="pl-4">return Math.pow(n, 1.8);</p>
                <p>&#125;</p>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-gradient-to-br from-[#2a211b] to-[#1d1713] p-4">
                <div>
                  <p className="text-xs font-bold text-idam-amber">Figma Frame — Huddle Mat</p>
                  <p className="mt-1 text-xs text-white/70">
                    Drag your cursor across this view to draw fading laser strokes, or switch to
                    Sticky Pointer to drop an 8-second pin.
                  </p>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="h-16 rounded-lg bg-idam-ember/30 p-2 text-[10px]">
                    Open Floor
                  </div>
                  <div className="h-16 rounded-lg bg-idam-sage/30 p-2 text-[10px]">
                    Huddle Bubble
                  </div>
                  <div className="h-16 rounded-lg bg-idam-sky/30 p-2 text-[10px]">
                    Glass Room
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-white/50">
              Normalized [0..1] pointer coordinates keep laser strokes aligned across every
              viewer&apos;s aspect ratio.
            </p>
          </div>
        )}

        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            const pt = toNormalized(e);
            if (tool === 'STICKY') {
              const sticky: StickyPointer = {
                id: `pin-${Date.now()}`,
                userId: 'local-user',
                userName,
                color: userColor,
                nx: pt.x,
                ny: pt.y,
                label: stickyLabel.trim() || 'Look here',
                createdAt: Date.now(),
              };
              stickiesRef.current = [...stickiesRef.current, sticky];
              liveKitRef.current?.sendAnnotation({ kind: 'STICKY', sticky });
              return;
            }
            activeStrokeRef.current = {
              id: `stroke-${Date.now()}`,
              userId: 'local-user',
              color: userColor,
              points: [pt],
              createdAt: Date.now(),
            };
          }}
          onPointerMove={(e) => {
            const pt = toNormalized(e);
            liveKitRef.current?.sendAnnotation({
              kind: 'CURSOR',
              cursor: {
                userId: 'local-user',
                name: userName,
                color: userColor,
                nx: pt.x,
                ny: pt.y,
                updatedAt: Date.now(),
              },
            });
            if (!activeStrokeRef.current) return;
            activeStrokeRef.current.points.push(pt);
            activeStrokeRef.current.createdAt = Date.now();
          }}
          onPointerUp={() => {
            if (activeStrokeRef.current) {
              const completed = {
                ...activeStrokeRef.current,
                createdAt: Date.now(),
              };
              strokesRef.current.push(completed);
              liveKitRef.current?.sendAnnotation({ kind: 'STROKE', stroke: completed });
              activeStrokeRef.current = null;
            }
          }}
          onPointerLeave={() => {
            if (activeStrokeRef.current) {
              const completed = {
                ...activeStrokeRef.current,
                createdAt: Date.now(),
              };
              strokesRef.current.push(completed);
              liveKitRef.current?.sendAnnotation({ kind: 'STROKE', stroke: completed });
              activeStrokeRef.current = null;
            }
          }}
          className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
        />
      </div>
    </div>
  );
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
