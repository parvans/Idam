'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Lock,
  Mic,
  MicOff,
  MonitorUp,
  PenTool,
  Radio,
  Sparkles,
  Video,
  VideoOff,
} from 'lucide-react';
import { useLocalProfileStore } from '@/store/useLocalProfileStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { TldrawCanvas } from '@/components/room/TldrawCanvas';
import { ScreenAnnotationStage } from '@/components/room/ScreenAnnotationStage';
import { RoomArtifactsPanel } from '@/components/room/RoomArtifactsPanel';

function FocusedRoomContent() {
  const params = useParams<{ slug: string; roomId: string }>();
  const searchParams = useSearchParams();
  const slug = params?.slug ?? 'idam-hq';
  const roomId = params?.roomId ?? 'room-design-studio';

  const isGuest = searchParams.get('guest') === 'true';
  const guestName = searchParams.get('name');

  const profile = useLocalProfileStore();
  const me = useWorkspaceStore((s) => s.me);
  const peers = useWorkspaceStore((s) => s.peers);
  const layout = useWorkspaceStore((s) => s.layout);
  const roomArtifacts = useWorkspaceStore((s) => s.roomArtifacts);
  const toggleMyMute = useWorkspaceStore((s) => s.toggleMyMute);
  const toggleMyCamera = useWorkspaceStore((s) => s.toggleMyCamera);
  const updateRoomArtifact = useWorkspaceStore((s) => s.updateRoomArtifact);

  const [mode, setMode] = useState<'WHITEBOARD' | 'SCREEN'>('WHITEBOARD');
  const [capturingRecap, setCapturingRecap] = useState(false);

  const zone = layout.zones.find((z) => z.id === roomId);
  const roomTitle = zone?.name ?? (roomId === 'room-war-room' ? 'Incident & War Room' : 'Design Studio');
  const displayName = isGuest ? guestName || 'External Guest' : profile.name || me.name;
  const occupants = peers.filter((p) => p.currentRoomId === roomId);

  const handleToggleRecap = () => {
    if (capturingRecap) {
      const existing = roomArtifacts[roomId] ?? {
        roomId,
        roomName: roomTitle,
        scratchpad: '',
        pinnedLinks: [],
        recaps: [],
      };
      updateRoomArtifact(roomId, {
        recaps: [
          {
            id: `recap-${Date.now()}`,
            roomId,
            createdAt: 'Just now',
            participants: [displayName, ...occupants.map((o) => o.name)],
            bullets: [
              `Completed focused session inside ${roomTitle} with audio isolation enabled.`,
              'Updated collaborative whiteboard & shared markdown scratchpad artifacts.',
              'Aligned on next sprint milestones before leaving the room.',
            ],
            actionItems: [`${displayName}: Share room summary with workspace.`],
          },
          ...existing.recaps,
        ],
      });
    }
    setCapturingRecap((v) => !v);
  };

  return (
    <div className="flex h-screen flex-col bg-idam-cream text-idam-ink">
      {/* Top Room Header + Background Spatial Audio Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-idam-stone bg-white px-5 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          {!isGuest ? (
            <Link
              href={`/workspace/${slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-idam-stone bg-idam-cream px-3 py-1.5 text-xs font-semibold text-idam-ink hover:bg-idam-sand"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Office Floor
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-idam-amber/15 px-3 py-1.5 text-xs font-semibold text-idam-bark">
              <Lock className="h-3.5 w-3.5 text-idam-amber" />
              Guest Pass • Scoped to {roomTitle}
            </span>
          )}

          <div>
            <h1 className="text-sm font-bold text-idam-ink">{roomTitle}</h1>
            <p className="text-[11px] text-idam-bark/75">
              Audio Isolated • {occupants.length + 1} in room ({displayName}
              {occupants.length > 0 ? `, ${occupants.map((o) => o.name).join(', ')}` : ''})
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 rounded-xl bg-idam-cream p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode('WHITEBOARD')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              mode === 'WHITEBOARD'
                ? 'bg-white text-idam-ink shadow-sm'
                : 'text-idam-bark/75 hover:text-idam-ink'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Multiplayer Whiteboard
          </button>
          <button
            type="button"
            onClick={() => setMode('SCREEN')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              mode === 'SCREEN'
                ? 'bg-white text-idam-ink shadow-sm'
                : 'text-idam-bark/75 hover:text-idam-ink'
            }`}
          >
            <MonitorUp className="h-3.5 w-3.5" />
            Screen &amp; Multi-Cursor Annotate
          </button>
        </div>

        {/* Audio-First Room Media + AI Recap Controls */}
        <div className="flex items-center gap-2">
          {!isGuest && (
            <button
              type="button"
              onClick={handleToggleRecap}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                capturingRecap
                  ? 'bg-idam-rose text-white'
                  : 'border border-idam-stone bg-idam-cream text-idam-ink hover:bg-idam-sand'
              }`}
            >
              {capturingRecap ? (
                <>
                  <Radio className="h-3.5 w-3.5 animate-pulse" />
                  Stop &amp; Summarize Recap
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-idam-ember" />
                  Capture Recap
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={toggleMyMute}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              me.isMuted
                ? 'bg-idam-rose/10 text-idam-rose'
                : 'bg-idam-sage text-white'
            }`}
          >
            {me.isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            {me.isMuted ? 'Muted' : 'Mic Live'}
          </button>

          <button
            type="button"
            onClick={toggleMyCamera}
            className={`rounded-xl p-2 ${
              me.isCameraOn ? 'bg-idam-ink text-white' : 'bg-idam-cream text-idam-bark'
            }`}
            aria-label="Toggle room camera"
          >
            {me.isCameraOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Collaboration Stage + Persistent Artifacts Sidebar */}
      <div className="flex flex-1 flex-col gap-4 overflow-hidden p-4 lg:flex-row">
        <div className="min-h-[420px] flex-1">
          {mode === 'WHITEBOARD' ? (
            <TldrawCanvas roomId={roomId} />
          ) : (
            <ScreenAnnotationStage
              userName={displayName}
              userColor={profile.avatarColor || me.avatarColor}
              workspaceSlug={slug}
              roomId={roomId}
            />
          )}
        </div>

        <RoomArtifactsPanel
          workspaceSlug={slug}
          roomId={roomId}
          userName={displayName}
          isGuest={isGuest}
        />
      </div>
    </div>
  );
}

export default function FocusedRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-idam-cream text-sm text-idam-bark">
          Opening collaboration room…
        </div>
      }
    >
      <FocusedRoomContent />
    </Suspense>
  );
}
