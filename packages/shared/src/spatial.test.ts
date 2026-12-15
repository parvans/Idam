import { describe, expect, it } from 'vitest';
import {
  computeHuddleClusters,
  computeMemberAudioState,
  computeSpatialGain,
  computeStereoPan,
  detectZone,
  resolveWallCollisions,
} from './spatial';
import { DEFAULT_OFFICE_LAYOUT, INITIAL_SIMULATED_MEMBERS } from './presets';

describe('spatial audio & physics helpers', () => {
  it('computes full gain inside rMin and zero beyond rMax', () => {
    expect(computeSpatialGain(0, 90, 340)).toBe(1);
    expect(computeSpatialGain(90, 90, 340)).toBe(1);
    expect(computeSpatialGain(340, 90, 340)).toBe(0);
    expect(computeSpatialGain(500, 90, 340)).toBe(0);
    const mid = computeSpatialGain(215, 90, 340);
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(0.4);
  });

  it('clamps stereo panning within [-0.85, 0.85]', () => {
    expect(computeStereoPan(-1000, 340)).toBe(-0.85);
    expect(computeStereoPan(1000, 340)).toBe(0.85);
    expect(computeStereoPan(0, 340)).toBe(0);
  });

  it('strictly isolates walled Meeting Room audio from outside members', () => {
    const inside = { x: 1850, y: 260, currentRoomId: 'room-design-studio', huddleId: null, deskState: 'OPEN_DOOR' as const };
    const outside = { x: 1620, y: 260, currentRoomId: null, huddleId: null, deskState: 'OPEN_DOOR' as const };
    const sameRoom = { x: 1920, y: 310, currentRoomId: 'room-design-studio', huddleId: null, deskState: 'OPEN_DOOR' as const };

    const isolated = computeMemberAudioState(outside, inside, DEFAULT_OFFICE_LAYOUT);
    expect(isolated.audible).toBe(false);
    expect(isolated.gain).toBe(0);
    expect(isolated.reason).toBe('ISOLATED');

    const shared = computeMemberAudioState(inside, sameRoom, DEFAULT_OFFICE_LAYOUT);
    expect(shared.audible).toBe(true);
    expect(shared.gain).toBe(1);
    expect(shared.reason).toBe('ROOM');
  });

  it('detects the most specific zone containing a point', () => {
    const matZone = detectZone({ x: 1100, y: 540 }, DEFAULT_OFFICE_LAYOUT.zones);
    expect(matZone?.id).toBe('mat-pairing-oak');

    const roomZone = detectZone({ x: 1900, y: 300 }, DEFAULT_OFFICE_LAYOUT.zones);
    expect(roomZone?.id).toBe('room-design-studio');
  });

  it('pushes avatars out of solid/glass walls while keeping doorway gaps open', () => {
    // Hit top wall of Design Studio
    const pushed = resolveWallCollisions(
      { x: 1800, y: 86 },
      22,
      DEFAULT_OFFICE_LAYOUT.walls,
      DEFAULT_OFFICE_LAYOUT.worldWidth,
      DEFAULT_OFFICE_LAYOUT.worldHeight
    );
    expect(pushed.y).toBeLessThanOrEqual(80);

    // Pass cleanly through Design Studio doorway (y: 260..380)
    const doorway = resolveWallCollisions(
      { x: 1667, y: 320 },
      22,
      DEFAULT_OFFICE_LAYOUT.walls,
      DEFAULT_OFFICE_LAYOUT.worldWidth,
      DEFAULT_OFFICE_LAYOUT.worldHeight
    );
    expect(doorway.x).toBe(1667);
    expect(doorway.y).toBe(320);
  });

  it('forms ephemeral huddle bubbles when open-floor eligible members gather', () => {
    const members = [
      { ...INITIAL_SIMULATED_MEMBERS[1], id: 'u1', x: 1000, y: 520, currentRoomId: null, deskState: 'OPEN_DOOR' as const },
      { ...INITIAL_SIMULATED_MEMBERS[2], id: 'u2', x: 1060, y: 540, currentRoomId: null, deskState: 'PAIRING' as const },
    ];
    const huddles = computeHuddleClusters(members, DEFAULT_OFFICE_LAYOUT.zones, 125);
    expect(huddles).toHaveLength(1);
    expect(huddles[0].memberIds).toEqual(['u1', 'u2']);
    expect(huddles[0].matId).toBe('mat-pairing-oak');
  });
});
