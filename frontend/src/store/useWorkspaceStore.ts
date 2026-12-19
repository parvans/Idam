'use client';

import { create } from 'zustand';
import {
  DEFAULT_OFFICE_LAYOUT,
  INITIAL_POST_ITS,
  INITIAL_ROOM_ARTIFACTS,
  INITIAL_SIMULATED_MEMBERS,
  WATERCOOLER_PROMPTS,
  computeHuddleClusters,
  detectZone,
  type DeskState,
  type EmojiBurst,
  type FloorplanLayout,
  type HuddleBubble,
  type KnockEvent,
  type Point,
  type PostItNote,
  type PresenceMember,
  type RoomArtifact,
  type ShoulderTapState,
} from '@idam/shared';
import { idamApi } from '@/adapters/apiClient';
import { getActiveSocketClient } from '@/adapters/socketClient';

export interface WaveRipple {
  id: string;
  x: number;
  y: number;
  color: string;
  createdAt: number;
}

interface WorkspaceState {
  layout: FloorplanLayout;
  isLiveSocket: boolean;
  me: PresenceMember;
  peers: PresenceMember[];
  huddles: HuddleBubble[];
  postIts: PostItNote[];
  roomArtifacts: Record<string, RoomArtifact>;
  incomingKnocks: KnockEvent[];
  statusToast: string | null;
  shoulderTap: ShoulderTapState | null;
  waves: WaveRipple[];
  emojiBursts: EmojiBurst[];
  selectedPeerId: string | null;
  selectedDeskId: string | null;
  walkTarget: Point | null;
  ambientSound: {
    trackId: string | null;
    volume: number;
    muted: boolean;
  };
  coffeeMatch: {
    status: 'IDLE' | 'SEARCHING' | 'MATCHED';
    partnerName?: string;
    prompt: string;
  };

  hydrateMeFromProfile: (profile: {
    name: string;
    title: string;
    avatarColor: string;
    deskState: DeskState;
    activityPointer: string;
    trinkets: string[];
    statusQuote: string;
  }) => void;
  setMyPosition: (x: number, y: number, vx?: number, vy?: number) => void;
  setWalkTarget: (point: Point | null) => void;
  setMyDeskState: (deskState: DeskState) => void;
  setMyActivityPointer: (activityPointer: string) => void;
  toggleMyMute: () => void;
  toggleMyCamera: () => void;
  toggleMyScreenShare: () => void;
  toggleMyDndShield: () => void;
  toggleMySpotify: () => void;
  setMyTrinkets: (trinkets: string[], statusQuote: string) => void;
  setPeers: (peers: PresenceMember[]) => void;
  selectPeer: (peerId: string | null) => void;
  selectDesk: (deskId: string | null) => void;
  clearToast: () => void;
  showToast: (message: string) => void;

  sendKnock: (targetUserId: string) => void;
  simulateIncomingKnock: () => void;
  replyToKnock: (knockId: string, action: 'ACCEPT' | 'FIVE_MINS') => void;
  startShoulderTap: (targetUserId: string) => boolean;
  stopShoulderTap: () => void;

  triggerEmojiBurst: (emoji: string, at?: Point) => void;
  sendHighFive: (targetUserId: string) => void;

  addPostIt: (
    deskId: string,
    recipientId: string,
    message: string,
    color: PostItNote['color']
  ) => void;
  markPostItRead: (id: string) => void;

  setAmbientSound: (patch: Partial<WorkspaceState['ambientSound']>) => void;
  requestCoffeeMatch: () => void;
  cancelCoffeeMatch: () => void;

  updateLayout: (layout: FloorplanLayout) => void;
  updateRoomArtifact: (roomId: string, patch: Partial<RoomArtifact>) => void;
  toggleHuddleRecapCapture: (huddleId: string) => void;

  setLiveSocket: (connected: boolean) => void;
  applyRemoteSnapshot: (members: PresenceMember[]) => void;
  applyRemoteDeltas: (
    deltas: Array<
      Pick<
        PresenceMember,
        'id' | 'x' | 'y' | 'vx' | 'vy' | 'currentZoneId' | 'currentRoomId' | 'huddleId'
      >
    >
  ) => void;
  upsertRemoteMember: (member: PresenceMember) => void;
  removeRemoteMember: (userId: string) => void;
  receiveIncomingKnock: (knock: KnockEvent) => void;
  receiveEmojiBurst: (burst: EmojiBurst) => void;
}

const INITIAL_ME: PresenceMember = {
  id: 'local-user',
  name: 'Alex Morgan',
  initials: 'AM',
  title: 'Product Engineer',
  role: 'MEMBER',
  avatarColor: '#e0643b',
  x: 980,
  y: 310,
  vx: 0,
  vy: 0,
  deskState: 'OPEN_DOOR',
  activityPointer: 'Exploring Idam spatial floorplan',
  currentZoneId: 'zone-open-floor',
  currentRoomId: null,
  huddleId: null,
  isMuted: true, // Privacy by default
  isCameraOn: false,
  isScreenSharing: false,
  isSpeaking: false,
  audioLevel: 0,
  trinkets: ['lamp', 'duck'],
  statusQuote: 'Building Idam',
};

function recomputeHuddles(
  me: PresenceMember,
  peers: PresenceMember[],
  layout: FloorplanLayout
): { me: PresenceMember; peers: PresenceMember[]; huddles: HuddleBubble[] } {
  const all = [me, ...peers];
  const huddles = computeHuddleClusters(all, layout.zones, layout.huddleMergeRadius);
  const byMember = new Map<string, string>();
  for (const h of huddles) {
    for (const id of h.memberIds) {
      byMember.set(id, h.id);
    }
  }
  return {
    me: { ...me, huddleId: byMember.get(me.id) ?? null },
    peers: peers.map((p) => ({ ...p, huddleId: byMember.get(p.id) ?? null })),
    huddles,
  };
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  layout: DEFAULT_OFFICE_LAYOUT,
  isLiveSocket: false,
  me: INITIAL_ME,
  peers: INITIAL_SIMULATED_MEMBERS,
  huddles: computeHuddleClusters(
    [INITIAL_ME, ...INITIAL_SIMULATED_MEMBERS],
    DEFAULT_OFFICE_LAYOUT.zones,
    DEFAULT_OFFICE_LAYOUT.huddleMergeRadius
  ),
  postIts: INITIAL_POST_ITS,
  roomArtifacts: INITIAL_ROOM_ARTIFACTS,
  incomingKnocks: [],
  statusToast: null,
  shoulderTap: null,
  waves: [],
  emojiBursts: [],
  selectedPeerId: null,
  selectedDeskId: null,
  walkTarget: null,
  ambientSound: {
    trackId: 'lofi',
    volume: 0.45,
    muted: true,
  },
  coffeeMatch: {
    status: 'IDLE',
    prompt: WATERCOOLER_PROMPTS[0],
  },

  hydrateMeFromProfile: (profile) =>
    set((state) => {
      const initials =
        profile.name
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((s) => s[0]?.toUpperCase() ?? '')
          .join('') || 'ME';
      const nextMe: PresenceMember = {
        ...state.me,
        name: profile.name,
        initials,
        title: profile.title,
        avatarColor: profile.avatarColor,
        deskState: profile.deskState,
        activityPointer: profile.activityPointer,
        trinkets: profile.trinkets,
        statusQuote: profile.statusQuote,
      };
      return recomputeHuddles(nextMe, state.peers, state.layout);
    }),

  setMyPosition: (x, y, vx = 0, vy = 0) =>
    set((state) => {
      const zone = detectZone({ x, y }, state.layout.zones);
      const nextMe: PresenceMember = {
        ...state.me,
        x,
        y,
        vx,
        vy,
        currentZoneId: zone?.id ?? 'zone-open-floor',
        currentRoomId: zone?.type === 'MEETING_ROOM' ? zone.id : null,
      };
      return recomputeHuddles(nextMe, state.peers, state.layout);
    }),

  setWalkTarget: (walkTarget) => set({ walkTarget }),

  setMyDeskState: (deskState) => {
    set((state) => {
      const nextMe = { ...state.me, deskState };
      return recomputeHuddles(nextMe, state.peers, state.layout);
    });
    getActiveSocketClient()?.emitState(deskState, get().me.activityPointer);
  },

  setMyActivityPointer: (activityPointer) => {
    set((state) => ({ me: { ...state.me, activityPointer } }));
    getActiveSocketClient()?.emitState(get().me.deskState, activityPointer);
  },

  toggleMyMute: () => {
    set((state) => ({
      me: {
        ...state.me,
        isMuted: !state.me.isMuted,
        isSpeaking: state.me.isMuted,
      },
    }));
    const m = get().me;
    getActiveSocketClient()?.emitMedia(m.isMuted, m.isCameraOn, m.isScreenSharing);
  },

  toggleMyCamera: () => {
    set((state) => ({
      me: { ...state.me, isCameraOn: !state.me.isCameraOn },
    }));
    const m = get().me;
    getActiveSocketClient()?.emitMedia(m.isMuted, m.isCameraOn, m.isScreenSharing);
  },

  toggleMyScreenShare: () => {
    set((state) => ({
      me: { ...state.me, isScreenSharing: !state.me.isScreenSharing },
    }));
    const m = get().me;
    getActiveSocketClient()?.emitMedia(m.isMuted, m.isCameraOn, m.isScreenSharing);
  },

  toggleMyDndShield: () =>
    set((state) => {
      const active = !state.me.dndShield?.active;
      return {
        me: {
          ...state.me,
          dndShield: active
            ? {
                active: true,
                source: 'GOOGLE_CALENDAR',
                eventTitle: 'Focus Block (Calendar Sync)',
                untilIso: '16:00',
              }
            : undefined,
        },
        statusToast: active
          ? 'Calendar DND Shield activated around your desk.'
          : 'Calendar DND Shield cleared.',
      };
    }),

  toggleMySpotify: () =>
    set((state) => ({
      me: {
        ...state.me,
        spotifyTrack: state.me.spotifyTrack
          ? undefined
          : { title: 'Warmth', artist: 'Tycho' },
      },
    })),

  setMyTrinkets: (trinkets, statusQuote) =>
    set((state) => ({
      me: { ...state.me, trinkets, statusQuote },
      layout: {
        ...state.layout,
        desks: state.layout.desks.map((d) =>
          d.ownerId === state.me.id ? { ...d, trinkets, statusQuote } : d
        ),
      },
    })),

  setPeers: (peers) =>
    set((state) => recomputeHuddles(state.me, peers, state.layout)),

  selectPeer: (selectedPeerId) => set({ selectedPeerId, selectedDeskId: null }),
  selectDesk: (selectedDeskId) => set({ selectedDeskId, selectedPeerId: null }),
  clearToast: () => set({ statusToast: null }),
  showToast: (statusToast) => set({ statusToast }),

  sendKnock: (targetUserId) => {
    const target = get().peers.find((p) => p.id === targetUserId);
    if (!target) return;

    const waveId = `wave-${Date.now()}`;
    set((state) => ({
      waves: [
        ...state.waves.filter((w) => Date.now() - w.createdAt < 1800),
        { id: waveId, x: target.x, y: target.y, color: '#f0a24b', createdAt: Date.now() },
      ],
      statusToast: `Sent a gentle wave to ${target.name}…`,
    }));

    if (get().isLiveSocket) {
      getActiveSocketClient()?.emitKnock(targetUserId);
      return;
    }

    // Simulate realistic teammate response in UI mode
    setTimeout(() => {
      const currentTarget = get().peers.find((p) => p.id === targetUserId);
      if (!currentTarget) return;
      if (currentTarget.dndShield?.active) {
        set({
          statusToast: `${currentTarget.name} replied: "Give me 5 mins — finishing a focus block."`,
        });
      } else {
        set((state) => ({
          peers: state.peers.map((p) =>
            p.id === targetUserId ? { ...p, deskState: 'OPEN_DOOR', isMuted: false } : p
          ),
          statusToast: `${currentTarget.name} accepted your knock and opened audio!`,
        }));
      }
    }, 1500);
  },

  simulateIncomingKnock: () => {
    const peer = get().peers.find((p) => p.id === 'bot-leo') ?? get().peers[0];
    if (!peer) return;
    const knock: KnockEvent = {
      id: `knock-${Date.now()}`,
      fromUserId: peer.id,
      fromUserName: peer.name,
      fromAvatarColor: peer.avatarColor,
      toUserId: get().me.id,
      createdAt: Date.now(),
      status: 'PENDING',
    };
    set((state) => ({
      incomingKnocks: [...state.incomingKnocks, knock],
      waves: [
        ...state.waves.filter((w) => Date.now() - w.createdAt < 1800),
        { id: `wave-${Date.now()}`, x: state.me.x, y: state.me.y, color: '#e0643b', createdAt: Date.now() },
      ],
    }));
  },

  replyToKnock: (knockId, action) => {
    getActiveSocketClient()?.emitKnockReply(knockId, action);
    set((state) => {
      const knock = state.incomingKnocks.find((k) => k.id === knockId);
      const remaining = state.incomingKnocks.filter((k) => k.id !== knockId);
      if (!knock) return { incomingKnocks: remaining };

      if (action === 'ACCEPT') {
        return {
          incomingKnocks: remaining,
          me: { ...state.me, deskState: 'OPEN_DOOR', isMuted: false, isSpeaking: true },
          statusToast: `Opened audio with ${knock.fromUserName}.`,
        };
      }
      return {
        incomingKnocks: remaining,
        statusToast: `Let ${knock.fromUserName} know you'll ping them in 5 mins.`,
      };
    });
  },

  startShoulderTap: (targetUserId) => {
    const target = get().peers.find((p) => p.id === targetUserId);
    if (!target) return false;
    if (target.deskState === 'HEADPHONES_ON' || target.deskState === 'GRABBING_COFFEE') {
      set({
        statusToast: `${target.name} is in ${
          target.deskState === 'HEADPHONES_ON' ? 'Headphones On' : 'Away'
        } mode — use Gentle Knock instead.`,
      });
      return false;
    }
    set({
      shoulderTap: {
        active: true,
        fromUserId: get().me.id,
        targetUserId: target.id,
        targetUserName: target.name,
        startedAt: Date.now(),
        maxDurationMs: 15000,
      },
    });
    getActiveSocketClient()?.emitShoulderTapStart(targetUserId);
    return true;
  },

  stopShoulderTap: () => {
    const active = get().shoulderTap;
    if (active?.targetUserId) {
      getActiveSocketClient()?.emitShoulderTapEnd(active.targetUserId);
    }
    set({ shoulderTap: null });
  },

  triggerEmojiBurst: (emoji, at) => {
    const pos = at ?? { x: get().me.x, y: get().me.y };
    set((state) => {
      const burst: EmojiBurst = {
        id: `emoji-${Date.now()}-${Math.random()}`,
        userId: state.me.id,
        emoji,
        x: pos.x,
        y: pos.y,
        createdAt: Date.now(),
      };
      return {
        emojiBursts: [
          ...state.emojiBursts.filter((b) => Date.now() - b.createdAt < 2200),
          burst,
        ],
      };
    });
    getActiveSocketClient()?.emitEmoji(emoji, pos.x, pos.y);
  },

  sendHighFive: (targetUserId) => {
    const target = get().peers.find((p) => p.id === targetUserId);
    if (!target) return;
    get().triggerEmojiBurst('🙌', { x: target.x, y: target.y - 10 });
    set({ statusToast: `High-fived ${target.name}!` });
  },

  addPostIt: (deskId, recipientId, message, color) => {
    set((state) => {
      const note: PostItNote = {
        id: `postit-${Date.now()}`,
        deskId,
        recipientId,
        authorId: state.me.id,
        authorName: state.me.name,
        message,
        color,
        createdAt: 'Just now',
        readAt: null,
      };
      return {
        postIts: [note, ...state.postIts],
        statusToast: 'Post-It stuck onto desk!',
      };
    });
    const slug = get().layout.workspaceSlug;
    void idamApi.createPostIt(slug, { deskId, recipientId, message, color });
  },

  markPostItRead: (id) => {
    set((state) => ({
      postIts: state.postIts.map((n) =>
        n.id === id ? { ...n, readAt: new Date().toISOString() } : n
      ),
    }));
    const slug = get().layout.workspaceSlug;
    void idamApi.markPostItRead(slug, id);
  },

  setAmbientSound: (patch) =>
    set((state) => ({
      ambientSound: { ...state.ambientSound, ...patch },
    })),

  requestCoffeeMatch: () => {
    const prompt =
      WATERCOOLER_PROMPTS[Math.floor(Math.random() * WATERCOOLER_PROMPTS.length)];
    set({
      coffeeMatch: { status: 'SEARCHING', prompt },
    });
    setTimeout(() => {
      if (get().coffeeMatch.status !== 'SEARCHING') return;
      set({
        coffeeMatch: {
          status: 'MATCHED',
          partnerName: 'Priya Nair',
          prompt,
        },
        statusToast: '5-Minute Coffee Match ready with Priya Nair at the Watercooler!',
      });
    }, 1100);
  },

  cancelCoffeeMatch: () =>
    set((state) => ({
      coffeeMatch: { ...state.coffeeMatch, status: 'IDLE', partnerName: undefined },
    })),

  updateLayout: (layout) =>
    set((state) => ({
      layout,
      ...recomputeHuddles(state.me, state.peers, layout),
    })),

  updateRoomArtifact: (roomId, patch) =>
    set((state) => {
      const existing = state.roomArtifacts[roomId] ?? {
        roomId,
        roomName: roomId,
        scratchpad: '',
        pinnedLinks: [],
        recaps: [],
      };
      return {
        roomArtifacts: {
          ...state.roomArtifacts,
          [roomId]: { ...existing, ...patch },
        },
      };
    }),

  toggleHuddleRecapCapture: (huddleId) =>
    set((state) => ({
      huddles: state.huddles.map((h) =>
        h.id === huddleId ? { ...h, isCapturingRecap: !h.isCapturingRecap } : h
      ),
    })),

  setLiveSocket: (isLiveSocket) => set({ isLiveSocket }),

  applyRemoteSnapshot: (members) =>
    set((state) => {
      const remotePeers = members.filter((m) => m.id !== state.me.id);
      return recomputeHuddles(state.me, remotePeers, state.layout);
    }),

  applyRemoteDeltas: (deltas) =>
    set((state) => {
      const byId = new Map(deltas.map((d) => [d.id, d]));
      const nextPeers = state.peers.map((p) => {
        const d = byId.get(p.id);
        return d ? { ...p, ...d } : p;
      });
      return recomputeHuddles(state.me, nextPeers, state.layout);
    }),

  upsertRemoteMember: (member) =>
    set((state) => {
      if (member.id === state.me.id) return state;
      const exists = state.peers.some((p) => p.id === member.id);
      const nextPeers = exists
        ? state.peers.map((p) => (p.id === member.id ? member : p))
        : [...state.peers, member];
      return recomputeHuddles(state.me, nextPeers, state.layout);
    }),

  removeRemoteMember: (userId) =>
    set((state) => {
      const nextPeers = state.peers.filter((p) => p.id !== userId);
      return recomputeHuddles(state.me, nextPeers, state.layout);
    }),

  receiveIncomingKnock: (knock) =>
    set((state) => ({
      incomingKnocks: [...state.incomingKnocks, knock],
      waves: [
        ...state.waves.filter((w) => Date.now() - w.createdAt < 1800),
        {
          id: `wave-${Date.now()}`,
          x: state.me.x,
          y: state.me.y,
          color: '#e0643b',
          createdAt: Date.now(),
        },
      ],
    })),

  receiveEmojiBurst: (burst) =>
    set((state) => ({
      emojiBursts: [
        ...state.emojiBursts.filter((b) => Date.now() - b.createdAt < 2200),
        burst,
      ],
    })),
}));
