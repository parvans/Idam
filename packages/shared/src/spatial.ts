

import type {
  DeskState,
  FloorplanLayout,
  HuddleBubble,
  Point,
  PresenceMember,
  Rect,
  WallSegment,
  Zone,
} from './types';

// Deterministic 2D & audio math used identically by the 60fps Canvas frontend and the backend gateway:

// computeSpatialGain & computeStereoPan (smooth proximity volume falloff and stereo panning)

// computeMemberAudioState (enforces strict binary audio isolation inside walled Meeting Rooms)

// resolveWallCollisions (glides avatars smoothly along walls and through doorway gaps)

// detectZone & computeHuddleClusters (zone detection and ephemeral huddle bubble grouping)

/**
 * Calculates the distance between two points.
 * @param a The first point.
 * @param b The second point.
 * @returns The distance between the two points.
 */
export function distance(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Clamps a value between a minimum and maximum value.
 * @param value The value to clamp.
 * @param min The minimum value.
 * @param max The maximum value.
 * @returns The clamped value.
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Linearly interpolates between two values.
 * @param a The starting value.
 * @param b The ending value.
 * @param t The interpolation factor.
 * @returns The interpolated value.
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Smooth spatial proximity volume curve used by both the Canvas visualizer
 * and the Web Audio API GainNode.
 * Returns a normalized gain in [0, 1].
 * @param dist The distance between the two points.
 * @param rMin The minimum radius.
 * @param rMax The maximum radius.
 * @returns The gain value.
 */
export function computeSpatialGain(
  dist: number,
  rMin = 90,
  rMax = 340
): number {
  if (dist <= rMin) return 1;
  if (dist >= rMax || rMax <= rMin) return 0;
  const normalized = 1 - (dist - rMin) / (rMax - rMin);
  return Math.pow(clamp(normalized, 0, 1), 1.8);
}

/**
 * Computes Web Audio StereoPannerNode pan value in [-0.85, 0.85]
 * from horizontal displacement dx = speaker.x - listener.x.
 * @param dx The horizontal displacement between the two points.
 * @param rMax The maximum radius.
 * @returns The pan value.
 */
export function computeStereoPan(dx: number, rMax = 340): number {
  if (rMax <= 0) return 0;
  return clamp(dx / rMax, -0.85, 0.85);
}

/**
 * Checks if a point is inside a rectangle.
 * @param p The point to check.
 * @param rect The rectangle to check against.
 * @returns True if the point is inside the rectangle, false otherwise.
 */
export function pointInRect(p: Point, rect: Rect): boolean {
  return (
    p.x >= rect.x &&
    p.x <= rect.x + rect.width &&
    p.y >= rect.y &&
    p.y <= rect.y + rect.height
  );
}

/**
 * Determines the most specific zone containing point `p`.
 * Priority: MEETING_ROOM > HUDDLE_MAT > QUIET_ZONE > WATERCOOLER > OPEN_FLOOR.
 * @param p The point to check.
 * @param zones The zones to check against.
 * @returns The most specific zone containing the point.
 */
export function detectZone(p: Point, zones: Zone[]): Zone | null {
  const priority: Record<Zone['type'], number> = {
    MEETING_ROOM: 5,
    HUDDLE_MAT: 4,
    QUIET_ZONE: 3,
    WATERCOOLER: 2,
    OPEN_FLOOR: 1,
  };

  let best: Zone | null = null;
  let bestScore = -1;

  for (const zone of zones) {
    if (pointInRect(p, zone)) {
      const score = priority[zone.type];
      if (score > bestScore) {
        best = zone;
        bestScore = score;
      }
    }
  }

  return best;
}

/**
 * Resolves circle-vs-AABB wall collisions so avatars glide smoothly along walls
 * and pass cleanly through doorway gaps.
 * @param pos The position to resolve collisions for.
 * @param radius The radius of the circle.
 * @param walls The walls to resolve collisions against.
 * @param worldWidth The width of the world.
 * @param worldHeight The height of the world.
 * @returns The resolved position.
 */
export function resolveWallCollisions(
  pos: Point,
  radius: number,
  walls: WallSegment[],
  worldWidth: number,
  worldHeight: number
): Point {
  let x = clamp(pos.x, radius, worldWidth - radius);
  let y = clamp(pos.y, radius, worldHeight - radius);

  for (const wall of walls) {
    const closestX = clamp(x, wall.x, wall.x + wall.width);
    const closestY = clamp(y, wall.y, wall.y + wall.height);
    const dx = x - closestX;
    const dy = y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const overlap = radius - dist;
        x += (dx / dist) * overlap;
        y += (dy / dist) * overlap;
      } else {
        // Center is inside wall rect; push out along shortest axis.
        const leftPen = x - wall.x;
        const rightPen = wall.x + wall.width - x;
        const topPen = y - wall.y;
        const bottomPen = wall.y + wall.height - y;
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) x = wall.x - radius;
        else if (minPen === rightPen) x = wall.x + wall.width + radius;
        else if (minPen === topPen) y = wall.y - radius;
        else y = wall.y + wall.height + radius;
      }
    }
  }

  return {
    x: clamp(x, radius, worldWidth - radius),
    y: clamp(y, radius, worldHeight - radius),
  };
}

/**
 * Computes effective audio gain between two members, honoring:
 * 1. Walled Meeting Room isolation (binary inside same room; 0 across walls).
 * 2. Open-floor proximity attenuation curve.
 * @param listener The listener.
 * @param speaker The speaker.
 * @param layout The floorplan layout.
 * @returns The audio state.
 */
export function computeMemberAudioState(
  listener: Pick<PresenceMember, 'x' | 'y' | 'currentRoomId' | 'huddleId'>,
  speaker: Pick<PresenceMember, 'x' | 'y' | 'currentRoomId' | 'huddleId' | 'deskState'>,
  layout: Pick<FloorplanLayout, 'audioRadiusMin' | 'audioRadiusMax'>
): { audible: boolean; gain: number; pan: number; reason: 'ROOM' | 'HUDDLE' | 'PROXIMITY' | 'ISOLATED' } {
  if (listener.currentRoomId || speaker.currentRoomId) {
    if (listener.currentRoomId === speaker.currentRoomId) {
      return {
        audible: true,
        gain: 1,
        pan: computeStereoPan(speaker.x - listener.x, layout.audioRadiusMax),
        reason: 'ROOM',
      };
    }
    return { audible: false, gain: 0, pan: 0, reason: 'ISOLATED' };
  }

  if (listener.huddleId && listener.huddleId === speaker.huddleId) {
    return {
      audible: true,
      gain: 1,
      pan: computeStereoPan(speaker.x - listener.x, layout.audioRadiusMax),
      reason: 'HUDDLE',
    };
  }

  const dist = distance(listener, speaker);
  const gain = computeSpatialGain(dist, layout.audioRadiusMin, layout.audioRadiusMax);
  if (gain <= 0.01) {
    return { audible: false, gain: 0, pan: 0, reason: 'PROXIMITY' };
  }

  return {
    audible: true,
    gain,
    pan: computeStereoPan(speaker.x - listener.x, layout.audioRadiusMax),
    reason: 'PROXIMITY',
  };
}

const HUDDLE_ELIGIBLE_STATES = new Set<DeskState>(['OPEN_DOOR', 'PAIRING']);

/**
 * Computes ephemeral Huddle Bubbles from open-floor avatars that are close
 * together or standing on the same HUDDLE_MAT zone.
 * @param members The members to compute huddle clusters for.
 * @param zones The zones to compute huddle clusters for.
 * @param mergeRadius The radius to merge huddles at.
 * @returns The huddle clusters.
 */
export function computeHuddleClusters(
  members: PresenceMember[],
  zones: Zone[],
  mergeRadius = 125
): HuddleBubble[] {
  const openMembers = members.filter(
    (m) => !m.currentRoomId && HUDDLE_ELIGIBLE_STATES.has(m.deskState)
  );
  const visited = new Set<string>();
  const huddles: HuddleBubble[] = [];

  const memberMat = new Map<string, string | undefined>();
  for (const m of openMembers) {
    const z = detectZone(m, zones);
    if (z?.type === 'HUDDLE_MAT') {
      memberMat.set(m.id, z.id);
    }
  }

  for (const seed of openMembers) {
    if (visited.has(seed.id)) continue;

    const cluster: PresenceMember[] = [seed];
    visited.add(seed.id);
    const queue: PresenceMember[] = [seed];

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const candidate of openMembers) {
        if (visited.has(candidate.id)) continue;
        const sameMat =
          memberMat.get(current.id) !== undefined &&
          memberMat.get(current.id) === memberMat.get(candidate.id);
        if (sameMat || distance(current, candidate) <= mergeRadius) {
          visited.add(candidate.id);
          cluster.push(candidate);
          queue.push(candidate);
        }
      }
    }

    if (cluster.length >= 2) {
      const cx = cluster.reduce((acc, m) => acc + m.x, 0) / cluster.length;
      const cy = cluster.reduce((acc, m) => acc + m.y, 0) / cluster.length;
      const maxDist = cluster.reduce(
        (acc, m) => Math.max(acc, distance({ x: cx, y: cy }, m)),
        0
      );
      const sortedIds = cluster.map((m) => m.id).sort();
      const matId = cluster.map((m) => memberMat.get(m.id)).find(Boolean);

      huddles.push({
        id: `huddle-${sortedIds.join('_')}`,
        memberIds: sortedIds,
        center: { x: cx, y: cy },
        radius: Math.max(72, maxDist + 46),
        matId,
        isCapturingRecap: false,
        startedAt: Date.now(),
      });
    }
  }

  return huddles;
}
