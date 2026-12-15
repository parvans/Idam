'use client';

import { useEffect, useState } from 'react';
import {
  Footprints,
  Hand,
  Radio,
  ShieldAlert,
  StickyNote,
  X,
} from 'lucide-react';
import { DESK_STATE_META, computeMemberAudioState } from '@hearth/shared';
import type { SpatialAudioClient } from '@/audio/SpatialAudioClient';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

interface KnockAndTapOverlayProps {
  audioClientRef: React.MutableRefObject<SpatialAudioClient | null>;
  onOpenPostItForPeer: (peerId: string) => void;
}

export function KnockAndTapOverlay({
  audioClientRef,
  onOpenPostItForPeer,
}: KnockAndTapOverlayProps) {
  const me = useWorkspaceStore((s) => s.me);
  const peers = useWorkspaceStore((s) => s.peers);
  const layout = useWorkspaceStore((s) => s.layout);
  const selectedPeerId = useWorkspaceStore((s) => s.selectedPeerId);
  const incomingKnocks = useWorkspaceStore((s) => s.incomingKnocks);
  const shoulderTap = useWorkspaceStore((s) => s.shoulderTap);
  const statusToast = useWorkspaceStore((s) => s.statusToast);

  const selectPeer = useWorkspaceStore((s) => s.selectPeer);
  const setWalkTarget = useWorkspaceStore((s) => s.setWalkTarget);
  const sendKnock = useWorkspaceStore((s) => s.sendKnock);
  const replyToKnock = useWorkspaceStore((s) => s.replyToKnock);
  const startShoulderTap = useWorkspaceStore((s) => s.startShoulderTap);
  const stopShoulderTap = useWorkspaceStore((s) => s.stopShoulderTap);
  const sendHighFive = useWorkspaceStore((s) => s.sendHighFive);
  const clearToast = useWorkspaceStore((s) => s.clearToast);

  const [tapRemainingSec, setTapRemainingSec] = useState(15);

  useEffect(() => {
    if (!shoulderTap?.active) return;
    const id = setInterval(() => {
      const elapsed = Date.now() - shoulderTap.startedAt;
      const rem = Math.max(0, (shoulderTap.maxDurationMs - elapsed) / 1000);
      setTapRemainingSec(rem);
    }, 100);
    return () => clearInterval(id);
  }, [shoulderTap]);

  useEffect(() => {
    if (!statusToast) return;
    const timer = setTimeout(() => clearToast(), 4200);
    return () => clearTimeout(timer);
  }, [statusToast, clearToast]);

  const selectedPeer = peers.find((p) => p.id === selectedPeerId) ?? null;
  const selectedAudio = selectedPeer
    ? computeMemberAudioState(me, selectedPeer, layout)
    : null;

  return (
    <>
      {/* 15s Push-to-Talk Shoulder Tap Walkie-Talkie HUD */}
      {shoulderTap?.active && (
        <div className="fixed left-1/2 top-20 z-40 w-80 -translate-x-1/2 rounded-2xl border border-hearth-ember bg-hearth-ink px-4 py-3 text-white shadow-dock">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-2 text-hearth-amber">
              <Radio className="h-4 w-4 animate-pulse" />
              Shoulder Tap → {shoulderTap.targetUserName}
            </span>
            <span className="font-mono">{tapRemainingSec.toFixed(1)}s</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full bg-hearth-ember transition-all duration-100"
              style={{ width: `${(tapRemainingSec / 15) * 100}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-white/70">
            Release <kbd className="rounded bg-white/15 px-1 font-mono">Alt + T</kbd> or click
            Stop to end burst.
          </p>
        </div>
      )}

      {/* Non-blocking Gentle Knock Toasts */}
      {incomingKnocks.length > 0 && (
        <div className="fixed right-5 top-20 z-40 flex w-80 flex-col gap-2.5">
          {incomingKnocks.map((knock) => (
            <div
              key={knock.id}
              className="rounded-2xl border border-hearth-stone bg-white/95 p-4 shadow-dock backdrop-blur"
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: knock.fromAvatarColor }}
                >
                  👋
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-hearth-ink">
                    {knock.fromUserName} knocked gently
                  </p>
                  <p className="text-xs text-hearth-bark/75">
                    Wants a quick walk-up audio chat
                  </p>
                </div>
              </div>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => replyToKnock(knock.id, 'ACCEPT')}
                  className="flex-1 rounded-xl bg-hearth-sage px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-95"
                >
                  Accept (Opens Audio)
                </button>
                <button
                  type="button"
                  onClick={() => replyToKnock(knock.id, 'FIVE_MINS')}
                  className="flex-1 rounded-xl border border-hearth-stone bg-hearth-cream px-3 py-1.5 text-xs font-semibold text-hearth-ink transition hover:bg-hearth-sand"
                >
                  Give me 5 mins
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Status Toast Banner */}
      {statusToast && (
        <div className="fixed left-1/2 top-20 z-30 -translate-x-1/2 rounded-full border border-hearth-stone bg-white/95 px-4 py-2 text-xs font-semibold text-hearth-ink shadow-card backdrop-blur">
          {statusToast}
        </div>
      )}

      {/* Contextual Peer Action Card */}
      {selectedPeer && (
        <div className="fixed bottom-24 left-5 z-30 w-80 rounded-2xl border border-hearth-stone bg-white/95 p-4 shadow-dock backdrop-blur">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: selectedPeer.avatarColor }}
              >
                {selectedPeer.initials}
              </div>
              <div>
                <p className="text-sm font-bold text-hearth-ink">{selectedPeer.name}</p>
                <p className="text-xs text-hearth-bark/75">{selectedPeer.title}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => selectPeer(null)}
              className="rounded-lg p-1 text-hearth-bark/60 hover:bg-hearth-sand"
              aria-label="Close teammate card"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-hearth-sand px-2.5 py-0.5 font-semibold text-hearth-ink">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: DESK_STATE_META[selectedPeer.deskState].color }}
              />
              {DESK_STATE_META[selectedPeer.deskState].label}
            </span>
            {selectedAudio && (
              <span className="rounded-full bg-hearth-cream px-2.5 py-0.5 font-mono text-hearth-bark">
                {selectedAudio.reason === 'ISOLATED'
                  ? 'Room Isolated'
                  : `Audio ${Math.round(selectedAudio.gain * 100)}%`}
              </span>
            )}
          </div>

          {selectedPeer.activityPointer && (
            <p className="mt-2 text-xs text-hearth-bark/85">
              Activity: <span className="font-medium">{selectedPeer.activityPointer}</span>
            </p>
          )}

          {selectedPeer.dndShield?.active && (
            <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-hearth-amber/15 px-2.5 py-1.5 text-[11px] font-medium text-hearth-bark">
              <ShieldAlert className="h-3.5 w-3.5 text-hearth-amber" />
              DND Shield: {selectedPeer.dndShield.eventTitle} (until{' '}
              {selectedPeer.dndShield.untilIso})
            </div>
          )}

          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setWalkTarget({ x: selectedPeer.x - 56, y: selectedPeer.y });
                selectPeer(null);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-hearth-ink px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <Footprints className="h-3.5 w-3.5" />
              Walk Over
            </button>

            <button
              type="button"
              onClick={() => {
                audioClientRef.current?.playGentleKnockChime();
                sendKnock(selectedPeer.id);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-hearth-ember px-3 py-2 text-xs font-semibold text-white hover:opacity-95"
            >
              <Hand className="h-3.5 w-3.5" />
              Gentle Knock
            </button>

            <button
              type="button"
              onMouseDown={() => {
                if (startShoulderTap(selectedPeer.id)) {
                  audioClientRef.current?.playWalkieChirp();
                }
              }}
              onMouseUp={() => stopShoulderTap()}
              onMouseLeave={() => {
                if (shoulderTap?.active) stopShoulderTap();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-hearth-stone bg-hearth-cream px-3 py-2 text-xs font-semibold text-hearth-ink hover:bg-hearth-sand"
              title="Hold to transmit up to 15s (or hold Alt+T)"
            >
              <Radio className="h-3.5 w-3.5 text-hearth-ember" />
              Hold Tap (Alt+T)
            </button>

            <button
              type="button"
              onClick={() => sendHighFive(selectedPeer.id)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-hearth-stone bg-white px-3 py-2 text-xs font-semibold text-hearth-ink hover:bg-hearth-cream"
            >
              🙌 High-Five
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenPostItForPeer(selectedPeer.id)}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-hearth-stone py-1.5 text-xs font-medium text-hearth-bark hover:bg-hearth-cream"
          >
            <StickyNote className="h-3.5 w-3.5 text-hearth-amber" />
            Stick Post-It on {selectedPeer.name.split(' ')[0]}&apos;s Desk
          </button>
        </div>
      )}
    </>
  );
}
