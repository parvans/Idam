// Zod validation schemas and TypeScript interfaces for the whole app
import { z } from 'zod';

export const UserRoleSchema = z.enum(['OWNER', 'MEMBER', 'GUEST']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const DeskStateSchema = z.enum([
  'OPEN_DOOR',
  'HEADPHONES_ON',
  'GRABBING_COFFEE',
  'PAIRING',
]);
export type DeskState = z.infer<typeof DeskStateSchema>;

export const DESK_STATE_META: Record<
  DeskState,
  { label: string; shortLabel: string; description: string; color: string; ringColor: string }
> = {
  OPEN_DOOR: {
    label: 'Open Door',
    shortLabel: 'Open Door',
    description: 'Happy to chat — walk up to start talking',
    color: '#22c55e',
    ringColor: 'rgba(34, 197, 94, 0.35)',
  },
  HEADPHONES_ON: {
    label: 'Headphones On',
    shortLabel: 'Deep Focus',
    description: 'Heads-down focus — knock gently before talking',
    color: '#ef4444',
    ringColor: 'rgba(239, 68, 68, 0.35)',
  },
  GRABBING_COFFEE: {
    label: 'Grabbing Coffee',
    shortLabel: 'Away / BRB',
    description: 'Stepped away — leave a desk Post-It note',
    color: '#f59e0b',
    ringColor: 'rgba(245, 158, 11, 0.35)',
  },
  PAIRING: {
    label: 'Pairing',
    shortLabel: 'Pairing',
    description: 'Open to drop-ins and live screen collaboration',
    color: '#3b82f6',
    ringColor: 'rgba(59, 130, 246, 0.35)',
  },
};

export const ZoneTypeSchema = z.enum([
  'OPEN_FLOOR',
  'QUIET_ZONE',
  'MEETING_ROOM',
  'HUDDLE_MAT',
  'WATERCOOLER',
]);
export type ZoneType = z.infer<typeof ZoneTypeSchema>;

export const PointSchema = z.object({
  x: z.number(),
  y: z.number(),
});
export type Point = z.infer<typeof PointSchema>;

export const RectSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});
export type Rect = z.infer<typeof RectSchema>;

export const WallSegmentSchema = RectSchema.extend({
  id: z.string(),
  roomId: z.string().optional(),
  kind: z.enum(['SOLID', 'GLASS']).default('GLASS'),
});
export type WallSegment = z.infer<typeof WallSegmentSchema>;

export const ZoneSchema = RectSchema.extend({
  id: z.string(),
  name: z.string(),
  type: ZoneTypeSchema,
  isolatedAudio: z.boolean().default(false),
  capacity: z.number().int().positive().optional(),
  accentColor: z.string().optional(),
});
export type Zone = z.infer<typeof ZoneSchema>;

export const DeskSchema = z.object({
  id: z.string(),
  ownerId: z.string().optional(),
  ownerName: z.string().optional(),
  x: z.number(),
  y: z.number(),
  width: z.number().default(112),
  height: z.number().default(68),
  trinkets: z.array(z.string()).default([]),
  statusQuote: z.string().optional(),
});
export type Desk = z.infer<typeof DeskSchema>;

export const FloorplanLayoutSchema = z.object({
  id: z.string(),
  workspaceSlug: z.string(),
  name: z.string(),
  worldWidth: z.number().default(2400),
  worldHeight: z.number().default(1600),
  audioRadiusMin: z.number().default(90),
  audioRadiusMax: z.number().default(340),
  huddleMergeRadius: z.number().default(125),
  huddleLeaveRadius: z.number().default(170),
  zones: z.array(ZoneSchema),
  walls: z.array(WallSegmentSchema),
  desks: z.array(DeskSchema),
  plants: z.array(PointSchema).default([]),
});
export type FloorplanLayout = z.infer<typeof FloorplanLayoutSchema>;

export interface DndShield {
  active: boolean;
  source: 'GOOGLE_CALENDAR' | 'OUTLOOK_CALENDAR' | 'MANUAL';
  eventTitle?: string;
  untilIso?: string;
}

export interface PresenceMember {
  id: string;
  name: string;
  initials: string;
  title: string;
  role: UserRole;
  avatarColor: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  deskState: DeskState;
  activityPointer?: string;
  currentZoneId: string;
  currentRoomId: string | null;
  huddleId: string | null;
  isMuted: boolean;
  isCameraOn: boolean;
  isScreenSharing: boolean;
  isSpeaking: boolean;
  audioLevel: number;
  dndShield?: DndShield;
  spotifyTrack?: { title: string; artist: string };
  trinkets: string[];
  statusQuote?: string;
  isBot?: boolean;
}

export interface HuddleBubble {
  id: string;
  memberIds: string[];
  center: Point;
  radius: number;
  matId?: string;
  isCapturingRecap: boolean;
  startedAt: number;
}

export interface KnockEvent {
  id: string;
  fromUserId: string;
  fromUserName: string;
  fromAvatarColor: string;
  toUserId: string;
  createdAt: number;
  status: 'PENDING' | 'ACCEPTED' | 'FIVE_MINS' | 'EXPIRED';
}

export interface ShoulderTapState {
  active: boolean;
  fromUserId: string;
  targetUserId: string;
  targetUserName: string;
  startedAt: number;
  maxDurationMs: number;
}

export interface PostItNote {
  id: string;
  deskId: string;
  recipientId: string;
  authorId: string;
  authorName: string;
  message: string;
  color: 'amber' | 'mint' | 'sky' | 'rose';
  createdAt: string;
  readAt?: string | null;
}

export interface PinnedLink {
  id: string;
  title: string;
  url: string;
  addedBy: string;
  createdAt: string;
}

export interface RoomRecap {
  id: string;
  roomId: string;
  createdAt: string;
  participants: string[];
  bullets: string[];
  actionItems: string[];
}

export interface RoomArtifact {
  roomId: string;
  roomName: string;
  scratchpad: string;
  pinnedLinks: PinnedLink[];
  recaps: RoomRecap[];
}

export interface AnnotationCursor {
  userId: string;
  name: string;
  color: string;
  nx: number;
  ny: number;
  updatedAt: number;
}

export interface AnnotationStroke {
  id: string;
  userId: string;
  color: string;
  points: Point[]; // normalized [0..1]
  createdAt: number;
}

export interface StickyPointer {
  id: string;
  userId: string;
  userName: string;
  color: string;
  nx: number;
  ny: number;
  label: string;
  createdAt: number;
}

export interface EmojiBurst {
  id: string;
  userId: string;
  emoji: string;
  x: number;
  y: number;
  createdAt: number;
}
