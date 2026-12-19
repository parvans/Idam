'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Compass,
  DoorOpen,
  Lock,
  PanelRight,
  Settings,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Camera } from '@/engine/Camera';
import { SpatialAudioClient } from '@/audio/SpatialAudioClient';
import { LiveKitSpatialBridge } from '@/audio/LiveKitSpatialBridge';
import { IdamSocketClient } from '@/adapters/socketClient';
import { useLocalProfileStore } from '@/store/useLocalProfileStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { WorkspaceCanvas } from './WorkspaceCanvas';
import { FloatingControlsDock } from './FloatingControlsDock';
import { KnockAndTapOverlay } from './KnockAndTapOverlay';
import { RightDrawer } from './RightDrawer';
import { PostItAndDeskModal } from './PostItAndDeskModal';

interface WorkspaceShellProps {
  workspaceSlug: string;
}

export function WorkspaceShell({ workspaceSlug }: WorkspaceShellProps) {
  const cameraRef = useRef(new Camera(980, 360, 0.92));
  const audioClientRef = useRef<SpatialAudioClient | null>(null);
  const socketClientRef = useRef<IdamSocketClient | null>(null);
  const liveKitRef = useRef<LiveKitSpatialBridge | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(true);
  const [spatialAudioEnabled, setSpatialAudioEnabled] = useState(false);
  const [deskModalOpen, setDeskModalOpen] = useState(false);
  const [postItTarget, setPostItTarget] = useState<{
    deskId: string;
    recipientId: string;
    recipientName: string;
  } | null>(null);

  const profile = useLocalProfileStore();
  const me = useWorkspaceStore((s) => s.me);
  const peers = useWorkspaceStore((s) => s.peers);
  const layout = useWorkspaceStore((s) => s.layout);
  const huddles = useWorkspaceStore((s) => s.huddles);
  const selectedDeskId = useWorkspaceStore((s) => s.selectedDeskId);
  const hydrateMeFromProfile = useWorkspaceStore((s) => s.hydrateMeFromProfile);
  const shoulderTap = useWorkspaceStore((s) => s.shoulderTap);
  const selectDesk = useWorkspaceStore((s) => s.selectDesk);
  const toggleHuddleRecapCapture = useWorkspaceStore((s) => s.toggleHuddleRecapCapture);

  useEffect(() => {
    if (!audioClientRef.current) {
      audioClientRef.current = new SpatialAudioClient();
    }
    const lk = new LiveKitSpatialBridge(audioClientRef.current);
    liveKitRef.current = lk;
    void lk.connect(workspaceSlug, 'floor');

    return () => {
      lk.disconnect();
      liveKitRef.current = null;
    };
  }, [workspaceSlug]);

  // Sync explicit hardware mic/camera/screen-share escalation & 15s Shoulder Tap to LiveKit
  useEffect(() => {
    const lk = liveKitRef.current;
    if (!lk?.isConnected()) return;
    const micLive = !me.isMuted || Boolean(shoulderTap?.active);
    void lk.setMicEnabled(micLive);
  }, [me.isMuted, shoulderTap?.active]);

  useEffect(() => {
    const lk = liveKitRef.current;
    if (!lk?.isConnected()) return;
    void lk.setCameraEnabled(me.isCameraOn);
  }, [me.isCameraOn]);

  useEffect(() => {
    const lk = liveKitRef.current;
    if (!lk?.isConnected()) return;
    void lk.setScreenShareEnabled(me.isScreenSharing);
  }, [me.isScreenSharing]);

  useEffect(() => {
    const client = new IdamSocketClient();
    socketClientRef.current = client;
    client.connect(workspaceSlug, {
      onConnected: () => useWorkspaceStore.getState().setLiveSocket(true),
      onDisconnected: () => useWorkspaceStore.getState().setLiveSocket(false),
      onSnapshot: ({ members }) => useWorkspaceStore.getState().applyRemoteSnapshot(members),
      onDelta: ({ deltas }) => useWorkspaceStore.getState().applyRemoteDeltas(deltas),
      onMemberUpdated: ({ member }) =>
        useWorkspaceStore.getState().upsertRemoteMember(member),
      onMemberLeft: ({ userId }) =>
        useWorkspaceStore.getState().removeRemoteMember(userId),
      onKnocked: (knock) => {
        audioClientRef.current?.playGentleKnockChime();
        useWorkspaceStore.getState().receiveIncomingKnock(knock);
      },
      onKnockResolved: ({ action, byUserId }) => {
        useWorkspaceStore
          .getState()
          .showToast(
            action === 'ACCEPT'
              ? `${byUserId} accepted your knock and opened audio!`
              : `${byUserId} asked for 5 mins.`
          );
      },
      onShoulderTap: ({ fromUserName, active }) => {
        if (active) {
          audioClientRef.current?.playWalkieChirp();
          useWorkspaceStore
            .getState()
            .showToast(`Walkie-Talkie Shoulder Tap from ${fromUserName}…`);
        }
      },
      onEmoji: (burst) => useWorkspaceStore.getState().receiveEmojiBurst(burst),
    });

    return () => {
      client.disconnect();
      socketClientRef.current = null;
    };
  }, [workspaceSlug]);

  useEffect(() => {
    hydrateMeFromProfile({
      name: profile.name,
      title: profile.title,
      avatarColor: profile.avatarColor,
      deskState: profile.deskState,
      activityPointer: profile.activityPointer,
      trinkets: profile.trinkets,
      statusQuote: profile.statusQuote,
    });
  }, [
    hydrateMeFromProfile,
    profile.name,
    profile.title,
    profile.avatarColor,
    profile.deskState,
    profile.activityPointer,
    profile.trinkets,
    profile.statusQuote,
  ]);

  // React to clicking a desk directly on the 2D floorplan
  useEffect(() => {
    if (!selectedDeskId) return;
    const desk = layout.desks.find((d) => d.id === selectedDeskId);
    if (!desk) return;
    if (desk.ownerId === me.id) {
      setDeskModalOpen(true);
    } else if (desk.ownerId) {
      setPostItTarget({
        deskId: desk.id,
        recipientId: desk.ownerId,
        recipientName: desk.ownerName ?? 'Teammate',
      });
    }
    selectDesk(null);
  }, [selectedDeskId, layout.desks, me.id, selectDesk]);

  const currentZone = layout.zones.find((z) => z.id === me.currentZoneId);
  const myHuddle = huddles.find((h) => h.id === me.huddleId) ?? null;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#efe6d8]">
      {/* 60fps 2D Spatial Office Canvas */}
      <WorkspaceCanvas
        cameraRef={cameraRef}
        audioClientRef={audioClientRef}
        socketClientRef={socketClientRef}
        liveKitRef={liveKitRef}
        spatialAudioEnabled={spatialAudioEnabled}
      />

      {/* Top Floating Header Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-4 z-30 flex flex-wrap items-center justify-between gap-3 px-5">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-idam-stone bg-white/95 px-3.5 py-2 shadow-dock backdrop-blur">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-idam-ember text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold text-idam-ink">{layout.name}</span>
          </Link>

          <span className="h-4 w-px bg-idam-stone" />

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-idam-bark">
            {currentZone?.type === 'MEETING_ROOM' ? (
              <Lock className="h-3.5 w-3.5 text-idam-amber" />
            ) : (
              <Compass className="h-3.5 w-3.5 text-idam-ember" />
            )}
            {currentZone?.name ?? 'Open Studio Floor'}
          </span>
        </div>

        {/* Active Room or Ephemeral Huddle Banner */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {me.currentRoomId && (
            <Link
              href={`/workspace/${workspaceSlug}/room/${me.currentRoomId}`}
              className="inline-flex items-center gap-2 rounded-2xl bg-idam-ink px-4 py-2 text-xs font-semibold text-white shadow-dock transition hover:opacity-90"
            >
              <DoorOpen className="h-4 w-4 text-idam-amber" />
              Enter {currentZone?.name} Whiteboard &amp; Screen Share
            </Link>
          )}

          {myHuddle && (
            <div className="flex items-center gap-2 rounded-2xl border border-idam-sage/40 bg-white/95 px-3.5 py-1.5 text-xs shadow-dock backdrop-blur">
              <Users className="h-3.5 w-3.5 text-idam-sage" />
              <span className="font-bold text-idam-ink">
                Huddle ({myHuddle.memberIds.length})
              </span>
              <button
                type="button"
                onClick={() => toggleHuddleRecapCapture(myHuddle.id)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                  myHuddle.isCapturingRecap
                    ? 'bg-idam-rose text-white'
                    : 'bg-idam-cream text-idam-bark hover:bg-idam-sand'
                }`}
              >
                {myHuddle.isCapturingRecap ? '● Capturing Recap' : 'Capture Recap'}
              </button>
              <Link
                href={`/workspace/${workspaceSlug}/room/room-design-studio`}
                className="rounded-lg bg-idam-ember px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                Annotate
              </Link>
            </div>
          )}
        </div>

        {/* Right Header Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSpatialAudioEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold shadow-dock backdrop-blur transition ${
              spatialAudioEnabled
                ? 'border-idam-sage bg-idam-sage text-white'
                : 'border-idam-stone bg-white/95 text-idam-ink hover:bg-idam-cream'
            }`}
          >
            {spatialAudioEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span>{spatialAudioEnabled ? 'Spatial Audio On' : 'Hear Spatial Demo'}</span>
          </button>

          <Link
            href={`/workspace/${workspaceSlug}/settings`}
            className="rounded-2xl border border-idam-stone bg-white/95 p-2.5 text-idam-ink shadow-dock backdrop-blur transition hover:bg-idam-cream"
            title="Space Builder & Integrations"
          >
            <Settings className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className={`rounded-2xl border p-2.5 shadow-dock backdrop-blur transition ${
              drawerOpen
                ? 'border-idam-ink bg-idam-ink text-white'
                : 'border-idam-stone bg-white/95 text-idam-ink hover:bg-idam-cream'
            }`}
            title="Toggle Studio Panel"
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Camera-attached Screen Share / Webcam preview pip when user toggles them */}
      {(me.isCameraOn || me.isScreenSharing) && (
        <div className="fixed bottom-24 right-5 z-20 flex w-60 flex-col gap-2 rounded-2xl border border-idam-stone bg-idam-ink p-3 text-white shadow-dock">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span>{me.isScreenSharing ? 'Screen Share Active' : 'Camera Preview'}</span>
            <Link
              href={`/workspace/${workspaceSlug}/room/room-design-studio`}
              className="text-idam-amber hover:underline"
            >
              Open Annotation →
            </Link>
          </div>
          <div className="flex h-28 items-center justify-center rounded-xl bg-white/10 text-xs text-white/75">
            {me.isScreenSharing
              ? 'Live screen stream ready for huddle cursors'
              : 'Camera preview active (audio-first escalated)'}
          </div>
        </div>
      )}

      {/* Knock, 15s Shoulder Tap & Peer Context Overlays */}
      <KnockAndTapOverlay
        audioClientRef={audioClientRef}
        onOpenPostItForPeer={(peerId) => {
          const peer = peers.find((p) => p.id === peerId);
          const desk = layout.desks.find((d) => d.ownerId === peerId);
          setPostItTarget({
            deskId: desk?.id ?? `desk-${peerId}`,
            recipientId: peerId,
            recipientName: peer?.name ?? 'Teammate',
          });
        }}
      />

      {/* Collapsible Right Drawer */}
      <RightDrawer
        workspaceSlug={workspaceSlug}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        audioClientRef={audioClientRef}
      />

      {/* Post-It Inbox / Composer & Personal Desk Modal */}
      <PostItAndDeskModal
        postItTarget={postItTarget}
        onClosePostIt={() => setPostItTarget(null)}
        deskModalOpen={deskModalOpen}
        onCloseDeskModal={() => setDeskModalOpen(false)}
      />

      {/* Bottom Floating Controls Dock */}
      <FloatingControlsDock
        onZoomIn={() => cameraRef.current.setZoom(cameraRef.current.zoom + 0.14)}
        onZoomOut={() => cameraRef.current.setZoom(cameraRef.current.zoom - 0.14)}
        onRecenter={() => cameraRef.current.recenter()}
        onOpenDeskModal={() => setDeskModalOpen(true)}
      />
    </div>
  );
}
