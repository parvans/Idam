import { detectZone, type FloorplanLayout, type PresenceMember } from '@hearth/shared';

/**
 * Drives gentle autonomous teammate movement & realistic voice cadence
 * during UI-first phases (Phases 2-3). Replaced by Socket.io deltas in Phase 5.
 */
export class SimulationBotDriver {
  private anchors = new Map<string, { x: number; y: number; phase: number }>();

  public step(
    peers: PresenceMember[],
    layout: FloorplanLayout,
    elapsedSec: number
  ): PresenceMember[] {
    return peers.map((peer, idx) => {
      if (!peer.isBot) return peer;

      if (!this.anchors.has(peer.id)) {
        this.anchors.set(peer.id, { x: peer.x, y: peer.y, phase: idx * 1.7 });
      }
      const anchor = this.anchors.get(peer.id)!;

      // Keep Deep Focus Maya stationary at her desk; let Open-Floor / Lounge peers drift gently
      const radius = peer.deskState === 'HEADPHONES_ON' ? 0 : peer.id === 'bot-priya' ? 28 : 14;
      const nextX = anchor.x + Math.cos(elapsedSec * 0.45 + anchor.phase) * radius;
      const nextY = anchor.y + Math.sin(elapsedSec * 0.35 + anchor.phase) * radius * 0.7;

      const zone = detectZone({ x: nextX, y: nextY }, layout.zones);
      const speakingPulse =
        !peer.isMuted && Math.sin(elapsedSec * 2.4 + anchor.phase) > -0.2;

      return {
        ...peer,
        x: nextX,
        y: nextY,
        vx: nextX - peer.x,
        vy: nextY - peer.y,
        currentZoneId: zone?.id ?? peer.currentZoneId,
        currentRoomId: zone?.type === 'MEETING_ROOM' ? zone.id : null,
        isSpeaking: speakingPulse,
        audioLevel: speakingPulse
          ? 0.35 + 0.35 * Math.abs(Math.sin(elapsedSec * 3.1 + anchor.phase))
          : 0,
      };
    });
  }
}
