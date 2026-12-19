'use client';

import { useEffect, useRef } from 'react';
import {
  AMBIENT_SOUNDSCAPES,
  computeMemberAudioState,
  distance,
  resolveWallCollisions,
  type Point,
} from '@idam/shared';
import { Camera } from '@/engine/Camera';
import { CanvasEngine } from '@/engine/CanvasEngine';
import { SimulationBotDriver } from '@/engine/SimulationBotDriver';
import { SpatialAudioClient } from '@/audio/SpatialAudioClient';
import type { LiveKitSpatialBridge } from '@/audio/LiveKitSpatialBridge';
import type { IdamSocketClient } from '@/adapters/socketClient';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

interface WorkspaceCanvasProps {
  cameraRef: React.MutableRefObject<Camera>;
  audioClientRef: React.MutableRefObject<SpatialAudioClient | null>;
  socketClientRef?: React.MutableRefObject<IdamSocketClient | null>;
  liveKitRef?: React.MutableRefObject<LiveKitSpatialBridge | null>;
  spatialAudioEnabled: boolean;
}

export function WorkspaceCanvas({
  cameraRef,
  audioClientRef,
  socketClientRef,
  liveKitRef,
  spatialAudioEnabled,
}: WorkspaceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef(new CanvasEngine());
  const botDriverRef = useRef(new SimulationBotDriver());
  const keysRef = useRef<Set<string>>(new Set());
  const dragModeRef = useRef<'NONE' | 'AVATAR' | 'PAN'>('NONE');
  const lastPointerRef = useRef<Point>({ x: 0, y: 0 });
  const pointerDownPosRef = useRef<Point>({ x: 0, y: 0 });

  // Sync spatial audio enablement & ambient soundscape
  const ambientSound = useWorkspaceStore((s) => s.ambientSound);

  useEffect(() => {
    if (!audioClientRef.current) {
      audioClientRef.current = new SpatialAudioClient();
    }
    audioClientRef.current.setEnabled(spatialAudioEnabled);
    if (spatialAudioEnabled) {
      const peers = useWorkspaceStore.getState().peers;
      peers.forEach((p, idx) => {
        if (!p.isMuted) {
          audioClientRef.current?.ensureSimulatedPeerVoice(p.id, 196 + idx * 44);
        }
      });
    }
  }, [spatialAudioEnabled, audioClientRef]);

  useEffect(() => {
    const client = audioClientRef.current;
    if (!client) return;
    if (ambientSound.muted || !ambientSound.trackId) {
      client.stopAmbientSoundscape();
      return;
    }
    const track = AMBIENT_SOUNDSCAPES.find((t) => t.id === ambientSound.trackId);
    if (track) {
      client.startAmbientSoundscape(
        track.freqBase,
        useWorkspaceStore.getState().ambientSound.volume
      );
    }
  }, [ambientSound.trackId, ambientSound.muted, audioClientRef]);

  useEffect(() => {
    audioClientRef.current?.setAmbientVolume(ambientSound.volume);
  }, [ambientSound.volume, audioClientRef]);

  // Keyboard movement (WASD / Arrows) + Alt+T Shoulder Tap hotkey
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      // Alt + T Push-to-Talk Shoulder Tap
      if (e.altKey && e.key.toLowerCase() === 't' && !e.repeat) {
        e.preventDefault();
        const state = useWorkspaceStore.getState();
        const candidate =
          (state.selectedPeerId &&
            state.peers.find((p) => p.id === state.selectedPeerId)) ||
          state.peers
            .slice()
            .sort((a, b) => distance(a, state.me) - distance(b, state.me))[0];

        if (candidate && state.startShoulderTap(candidate.id)) {
          audioClientRef.current?.playWalkieChirp();
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keysRef.current.add(k);
        useWorkspaceStore.getState().setWalkTarget(null);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k);

      if (k === 't' || e.key === 'Alt') {
        const tap = useWorkspaceStore.getState().shoulderTap;
        if (tap?.active) {
          useWorkspaceStore.getState().stopShoulderTap();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [audioClientRef]);

  // Enforce hard 15-second cap on Shoulder Tap PTT
  const shoulderTap = useWorkspaceStore((s) => s.shoulderTap);
  useEffect(() => {
    if (!shoulderTap?.active) return;
    const timer = setTimeout(() => {
      useWorkspaceStore.getState().stopShoulderTap();
      useWorkspaceStore
        .getState()
        .showToast('Shoulder Tap ended (15-second burst limit reached).');
    }, shoulderTap.maxDurationMs);
    return () => clearTimeout(timer);
  }, [shoulderTap]);

  // 60fps simulation & render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let botAccum = 0;
    const startTime = lastTime;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsedSec = (now - startTime) / 1000;

      const store = useWorkspaceStore.getState();
      const { layout, me, walkTarget } = store;

      // 1. Movement from WASD/Arrows or click-to-move waypoint
      const speed = 290;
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
      } else if (walkTarget) {
        const dx = walkTarget.x - me.x;
        const dy = walkTarget.y - me.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) {
          store.setWalkTarget(null);
        } else {
          const step = Math.min(dist, speed * dt);
          moveX = (dx / dist) * step;
          moveY = (dy / dist) * step;
        }
      }

      if (moveX !== 0 || moveY !== 0) {
        const resolved = resolveWallCollisions(
          { x: me.x + moveX, y: me.y + moveY },
          21,
          layout.walls,
          layout.worldWidth,
          layout.worldHeight
        );
        store.setMyPosition(resolved.x, resolved.y, moveX / dt, moveY / dt);
        socketClientRef?.current?.emitMove(resolved.x, resolved.y, moveX / dt, moveY / dt);
      }

      // 2. Step simulated teammates at ~20Hz when in standalone UI mode
      if (!store.isLiveSocket) {
        botAccum += dt;
        if (botAccum >= 0.05) {
          botAccum = 0;
          const nextPeers = botDriverRef.current.step(
            useWorkspaceStore.getState().peers,
            layout,
            elapsedSec
          );
          store.setPeers(nextPeers);
        }
      }

      // 3. Update spatial audio gain & stereo panning (Web Audio + LiveKit SFU culling)
      const latest = useWorkspaceStore.getState();
      if (liveKitRef?.current?.isConnected()) {
        liveKitRef.current.syncSpatialAudio(latest.me, latest.peers, latest.layout);
      } else if (audioClientRef.current?.isEnabled()) {
        for (const peer of latest.peers) {
          const audioState = computeMemberAudioState(latest.me, peer, latest.layout);
          audioClientRef.current.updatePeerSpatial(
            peer.id,
            peer.isMuted ? 0 : audioState.gain,
            audioState.pan
          );
        }
      }

      // 4. Camera follow & 60fps render
      cameraRef.current.follow(latest.me.x, latest.me.y, dt);
      if (canvasRef.current) {
        engineRef.current.render(canvasRef.current, cameraRef.current, {
          layout: latest.layout,
          me: latest.me,
          peers: latest.peers,
          huddles: latest.huddles,
          postIts: latest.postIts,
          waves: latest.waves,
          emojiBursts: latest.emojiBursts,
          walkTarget: latest.walkTarget,
          selectedPeerId: latest.selectedPeerId,
          shoulderTapTargetId: latest.shoulderTap?.active
            ? latest.shoulderTap.targetUserId
            : null,
          now: Date.now(),
        });
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [audioClientRef, cameraRef, liveKitRef, socketClientRef]);

  const getWorldPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return cameraRef.current.screenToWorld(
      { x: e.clientX - rect.left, y: e.clientY - rect.top },
      rect.width,
      rect.height
    );
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={(e) => {
        const world = getWorldPoint(e);
        const state = useWorkspaceStore.getState();
        pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
        lastPointerRef.current = { x: e.clientX, y: e.clientY };

        const distToMe = Math.hypot(world.x - state.me.x, world.y - state.me.y);
        if (distToMe <= 28) {
          dragModeRef.current = 'AVATAR';
          state.setWalkTarget(null);
          return;
        }

        const hitPeer = engineRef.current.hitTestPeer(world, state.peers);
        if (hitPeer) {
          state.selectPeer(hitPeer.id);
          return;
        }

        const hitDesk = engineRef.current.hitTestDesk(world, state.layout.desks);
        if (hitDesk) {
          state.selectDesk(hitDesk.id);
          return;
        }

        dragModeRef.current = 'PAN';
      }}
      onPointerMove={(e) => {
        if (dragModeRef.current === 'AVATAR') {
          const world = getWorldPoint(e);
          const state = useWorkspaceStore.getState();
          const resolved = resolveWallCollisions(
            world,
            21,
            state.layout.walls,
            state.layout.worldWidth,
            state.layout.worldHeight
          );
          state.setMyPosition(resolved.x, resolved.y);
        } else if (dragModeRef.current === 'PAN') {
          const dx = e.clientX - lastPointerRef.current.x;
          const dy = e.clientY - lastPointerRef.current.y;
          if (Math.hypot(e.clientX - pointerDownPosRef.current.x, e.clientY - pointerDownPosRef.current.y) > 5) {
            cameraRef.current.panByScreenDelta(dx, dy);
          }
          lastPointerRef.current = { x: e.clientX, y: e.clientY };
        }
      }}
      onPointerUp={(e) => {
        const moved = Math.hypot(
          e.clientX - pointerDownPosRef.current.x,
          e.clientY - pointerDownPosRef.current.y
        );
        if (dragModeRef.current === 'PAN' && moved <= 5) {
          // Treat short click on floor as click-to-move
          const world = getWorldPoint(e);
          const state = useWorkspaceStore.getState();
          state.selectPeer(null);
          state.selectDesk(null);
          state.setWalkTarget(world);
        }
        dragModeRef.current = 'NONE';
      }}
      onWheel={(e) => {
        const delta = e.deltaY > 0 ? -0.08 : 0.08;
        cameraRef.current.setZoom(cameraRef.current.zoom + delta);
      }}
      className="h-full w-full cursor-grab active:cursor-grabbing touch-none select-none"
    />
  );
}
