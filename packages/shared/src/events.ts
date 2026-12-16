import type {
  AnnotationCursor,
  AnnotationStroke,
  DeskState,
  DndShield,
  EmojiBurst,
  KnockEvent,
  PresenceMember,
  StickyPointer,
} from './types';

// Typed Socket.io ClientToServerEvents and ServerToClientEvents contracts 
// so frontend emits and backend listeners always match at compile time.

export interface ClientToServerEvents {
  'workspace:join': (payload: { workspaceSlug: string; roomId?: string }) => void;
  'avatar:move': (payload: { x: number; y: number; vx: number; vy: number; seq: number }) => void;
  'avatar:state': (payload: { deskState: DeskState; activityPointer?: string }) => void;
  'avatar:media': (payload: { isMuted: boolean; isCameraOn: boolean; isScreenSharing: boolean }) => void;
  'interaction:knock': (payload: { targetUserId: string }) => void;
  'interaction:knock_reply': (payload: { knockId: string; action: 'ACCEPT' | 'FIVE_MINS' }) => void;
  'interaction:shoulder_tap_start': (payload: { targetUserId: string }) => void;
  'interaction:shoulder_tap_end': (payload: { targetUserId: string }) => void;
  'interaction:emoji': (payload: { emoji: string; x: number; y: number }) => void;
  'interaction:high_five': (payload: { targetUserId: string }) => void;
  'annotation:cursor': (payload: Omit<AnnotationCursor, 'updatedAt'>) => void;
  'annotation:stroke': (payload: AnnotationStroke) => void;
  'annotation:sticky': (payload: StickyPointer) => void;
}

export interface ServerToClientEvents {
  'presence:snapshot': (payload: { members: PresenceMember[] }) => void;
  'presence:delta': (payload: {
    deltas: Array<Pick<PresenceMember, 'id' | 'x' | 'y' | 'vx' | 'vy' | 'currentZoneId' | 'currentRoomId' | 'huddleId'>>;
  }) => void;
  'presence:member_updated': (payload: { member: PresenceMember }) => void;
  'presence:member_left': (payload: { userId: string }) => void;
  'huddle:updated': (payload: { huddleId: string | null; memberIds: string[] }) => void;
  'interaction:knocked': (payload: KnockEvent) => void;
  'interaction:knock_resolved': (payload: { knockId: string; action: 'ACCEPT' | 'FIVE_MINS'; byUserId: string }) => void;
  'interaction:shoulder_tap': (payload: { fromUserId: string; fromUserName: string; active: boolean }) => void;
  'interaction:emoji': (payload: EmojiBurst) => void;
  'dnd:updated': (payload: { userId: string; dndShield: DndShield }) => void;
}
