'use client';

import {
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from 'livekit-client';
import {
  computeMemberAudioState,
  type AnnotationCursor,
  type AnnotationStroke,
  type FloorplanLayout,
  type PresenceMember,
  type StickyPointer,
} from '@idam/shared';
import { idamApi } from '@/adapters/apiClient';
import type { SpatialAudioClient } from '@/audio/SpatialAudioClient';

export type AnnotationDataMessage =
  | { kind: 'CURSOR'; cursor: AnnotationCursor }
  | { kind: 'STROKE'; stroke: AnnotationStroke }
  | { kind: 'STICKY'; sticky: StickyPointer }
  | { kind: 'CLEAR' };

export interface LiveKitBridgeCallbacks {
  onConnected?: (roomName: string) => void;
  onDisconnected?: () => void;
  onRemoteScreenTrack?: (participantId: string, track: RemoteTrack | null) => void;
  onAnnotationData?: (msg: AnnotationDataMessage) => void;
}

/**
 * Bridges LiveKit WebRTC SFU tracks into the Web Audio API SpatialAudioClient
 * with distance attenuation, walled-room SFU subscription culling, audio-first
 * cam/screen-share escalation, and unreliable DataChannel multi-cursor annotations.
 */
export class LiveKitSpatialBridge {
  private room: Room | null = null;
  private spatialAudio: SpatialAudioClient | null;
  private callbacks: LiveKitBridgeCallbacks;
  private connected = false;
  private subscriptionCache = new Map<string, boolean>();
  private lastCursorSentAt = 0;

  constructor(
    spatialAudio: SpatialAudioClient | null,
    callbacks: LiveKitBridgeCallbacks = {}
  ) {
    this.spatialAudio = spatialAudio;
    this.callbacks = callbacks;
  }

  public setSpatialAudioClient(client: SpatialAudioClient | null): void {
    this.spatialAudio = client;
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public async connect(workspaceSlug: string, roomId = 'floor'): Promise<boolean> {
    if (!idamApi.isConfigured()) return false;
    const tokenResp = await idamApi.fetchLiveKitToken(workspaceSlug, roomId);
    if (!tokenResp?.token || !tokenResp.livekitUrl) {
      return false;
    }

    this.disconnect();

    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
    });

    room.on(
      RoomEvent.TrackSubscribed,
      (
        track: RemoteTrack,
        publication: RemoteTrackPublication,
        participant: RemoteParticipant
      ) => {
        if (track.kind === Track.Kind.Audio && track.mediaStreamTrack) {
          const stream = new MediaStream([track.mediaStreamTrack]);
          this.spatialAudio?.setEnabled(true);
          this.spatialAudio?.attachPeerStream(participant.identity, stream);
        } else if (
          track.kind === Track.Kind.Video &&
          publication.source === Track.Source.ScreenShare
        ) {
          this.callbacks.onRemoteScreenTrack?.(participant.identity, track);
        }
      }
    );

    room.on(
      RoomEvent.TrackUnsubscribed,
      (
        track: RemoteTrack,
        publication: RemoteTrackPublication,
        participant: RemoteParticipant
      ) => {
        if (track.kind === Track.Kind.Audio) {
          this.spatialAudio?.removePeer(participant.identity);
        } else if (publication.source === Track.Source.ScreenShare) {
          this.callbacks.onRemoteScreenTrack?.(participant.identity, null);
        }
      }
    );

    room.on(RoomEvent.DataReceived, (payload: Uint8Array) => {
      try {
        const text = new TextDecoder().decode(payload);
        const parsed = JSON.parse(text) as AnnotationDataMessage;
        this.callbacks.onAnnotationData?.(parsed);
      } catch {
        // Ignore non-annotation data packets
      }
    });

    room.on(RoomEvent.Disconnected, () => {
      this.connected = false;
      this.callbacks.onDisconnected?.();
    });

    try {
      await room.connect(tokenResp.livekitUrl, tokenResp.token);
      // Privacy by default: never publish mic or camera automatically on connect
      this.room = room;
      this.connected = true;
      this.callbacks.onConnected?.(tokenResp.roomName);
      return true;
    } catch {
      this.room = null;
      this.connected = false;
      return false;
    }
  }

  public async setMicEnabled(enabled: boolean): Promise<void> {
    if (!this.room || !this.connected) return;
    await this.room.localParticipant.setMicrophoneEnabled(enabled);
  }

  public async setCameraEnabled(enabled: boolean): Promise<void> {
    if (!this.room || !this.connected) return;
    await this.room.localParticipant.setCameraEnabled(enabled);
  }

  public async setScreenShareEnabled(enabled: boolean): Promise<void> {
    if (!this.room || !this.connected) return;
    await this.room.localParticipant.setScreenShareEnabled(enabled);
  }

  /**
   * Updates Web Audio spatial gain/pan and dynamically subscribes/unsubscribes
   * SFU audio tracks based on proximity radius & walled Meeting Room boundaries.
   */
  public syncSpatialAudio(
    me: PresenceMember,
    peers: PresenceMember[],
    layout: FloorplanLayout
  ): void {
    if (!this.room || !this.connected) return;

    const peerById = new Map(peers.map((p) => [p.id, p]));
    for (const participant of this.room.remoteParticipants.values()) {
      const peer = peerById.get(participant.identity);
      if (!peer) continue;

      const state = computeMemberAudioState(me, peer, layout);
      this.spatialAudio?.updatePeerSpatial(
        peer.id,
        peer.isMuted ? 0 : state.gain,
        state.pan
      );

      // Hysteresis prevents rapid subscribe/unsubscribe churn at radius boundary
      const prevSub = this.subscriptionCache.get(peer.id);
      const shouldSub = state.audible;
      if (shouldSub !== prevSub) {
        this.subscriptionCache.set(peer.id, shouldSub);
        for (const pub of participant.audioTrackPublications.values()) {
          pub.setSubscribed(shouldSub);
        }
      }
    }
  }

  /**
   * Sends multi-cursor / laser / sticky pointer updates over LiveKit unreliable DataChannel.
   */
  public sendAnnotation(msg: AnnotationDataMessage): void {
    if (!this.room || !this.connected) return;
    if (msg.kind === 'CURSOR') {
      const now = performance.now();
      if (now - this.lastCursorSentAt < 33) return; // ~30Hz cursor cap
      this.lastCursorSentAt = now;
    }
    const bytes = new TextEncoder().encode(JSON.stringify(msg));
    const reliable = msg.kind !== 'CURSOR';
    void this.room.localParticipant.publishData(bytes, { reliable });
  }

  public disconnect(): void {
    if (this.room) {
      void this.room.disconnect();
      this.room = null;
    }
    this.connected = false;
    this.subscriptionCache.clear();
  }
}
