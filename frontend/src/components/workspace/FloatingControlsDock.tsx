'use client';

import { useState } from 'react';
import {
  Crosshair,
  Mic,
  MicOff,
  MonitorUp,
  Smile,
  Video,
  VideoOff,
  ZoomIn,
  ZoomOut,
  Pencil,
} from 'lucide-react';
import { DESK_STATE_META, type DeskState } from '@hearth/shared';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

const REACTION_EMOJIS = ['👋', '🎉', '🔥', '💡', '🙌', '☕'];

interface FloatingControlsDockProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecenter: () => void;
  onOpenDeskModal: () => void;
}

export function FloatingControlsDock({
  onZoomIn,
  onZoomOut,
  onRecenter,
  onOpenDeskModal,
}: FloatingControlsDockProps) {
  const me = useWorkspaceStore((s) => s.me);
  const toggleMyMute = useWorkspaceStore((s) => s.toggleMyMute);
  const toggleMyCamera = useWorkspaceStore((s) => s.toggleMyCamera);
  const toggleMyScreenShare = useWorkspaceStore((s) => s.toggleMyScreenShare);
  const setMyDeskState = useWorkspaceStore((s) => s.setMyDeskState);
  const setMyActivityPointer = useWorkspaceStore((s) => s.setMyActivityPointer);
  const triggerEmojiBurst = useWorkspaceStore((s) => s.triggerEmojiBurst);

  const [showStates, setShowStates] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [editingPointer, setEditingPointer] = useState(false);
  const [pointerDraft, setPointerDraft] = useState(me.activityPointer ?? '');

  const activeMeta = DESK_STATE_META[me.deskState];

  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2 px-3">
      {/* Desk State Popover */}
      {showStates && (
        <div className="pointer-events-auto grid w-80 gap-1.5 rounded-2xl border border-hearth-stone bg-white/95 p-2.5 shadow-dock backdrop-blur">
          {(Object.keys(DESK_STATE_META) as DeskState[]).map((key) => {
            const meta = DESK_STATE_META[key];
            const active = me.deskState === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setMyDeskState(key);
                  setShowStates(false);
                }}
                className={`flex items-start gap-2.5 rounded-xl px-3 py-2 text-left transition ${
                  active ? 'bg-hearth-sand' : 'hover:bg-hearth-cream'
                }`}
              >
                <span
                  className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <div>
                  <p className="text-xs font-bold text-hearth-ink">{meta.label}</p>
                  <p className="text-[11px] text-hearth-bark/75">{meta.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Emoji Burst Picker */}
      {showEmojis && (
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-hearth-stone bg-white/95 px-3 py-2 shadow-dock backdrop-blur">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                triggerEmojiBurst(emoji);
                setShowEmojis(false);
              }}
              className="rounded-xl p-1.5 text-xl transition hover:scale-125 hover:bg-hearth-cream"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Activity Pointer Editor */}
      {editingPointer && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setMyActivityPointer(pointerDraft.trim());
            setEditingPointer(false);
          }}
          className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-hearth-stone bg-white/95 p-2 shadow-dock backdrop-blur"
        >
          <input
            type="text"
            maxLength={55}
            value={pointerDraft}
            onChange={(e) => setPointerDraft(e.target.value)}
            placeholder="What are you working on?"
            className="w-60 rounded-xl border border-hearth-stone px-3 py-1.5 text-xs text-hearth-ink focus:border-hearth-ember focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-hearth-ember px-3 py-1.5 text-xs font-semibold text-white"
          >
            Save
          </button>
        </form>
      )}

      {/* Main Glassmorphic Floating Dock */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-hearth-stone bg-white/95 p-2 shadow-dock backdrop-blur">
        {/* Mic (Privacy-by-default explicit toggle) */}
        <button
          type="button"
          onClick={toggleMyMute}
          aria-label={me.isMuted ? 'Unmute microphone' : 'Mute microphone'}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            me.isMuted
              ? 'bg-hearth-rose/10 text-hearth-rose hover:bg-hearth-rose/20'
              : 'bg-hearth-sage text-white shadow-sm'
          }`}
        >
          {me.isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          <span>{me.isMuted ? 'Muted' : 'Mic Live'}</span>
        </button>

        {/* Camera */}
        <button
          type="button"
          onClick={toggleMyCamera}
          aria-label={me.isCameraOn ? 'Turn camera off' : 'Turn camera on'}
          className={`rounded-xl p-2 transition ${
            me.isCameraOn
              ? 'bg-hearth-ink text-white'
              : 'bg-hearth-cream text-hearth-bark hover:bg-hearth-sand'
          }`}
          title="Toggle Camera"
        >
          {me.isCameraOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
        </button>

        {/* Screen Share */}
        <button
          type="button"
          onClick={toggleMyScreenShare}
          aria-label="Toggle screen share"
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            me.isScreenSharing
              ? 'bg-hearth-sky text-white'
              : 'bg-hearth-cream text-hearth-bark hover:bg-hearth-sand'
          }`}
          title="Share Screen (Audio-first escalation)"
        >
          <MonitorUp className="h-4 w-4" />
          <span className="hidden sm:inline">
            {me.isScreenSharing ? 'Sharing' : 'Share'}
          </span>
        </button>

        <div className="mx-1 h-6 w-px bg-hearth-stone" />

        {/* Desk State Pill */}
        <button
          type="button"
          onClick={() => {
            setShowStates((v) => !v);
            setShowEmojis(false);
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-hearth-stone bg-hearth-cream/60 px-3 py-2 text-xs font-semibold text-hearth-ink transition hover:bg-hearth-sand"
        >
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: activeMeta.color }}
          />
          <span>{activeMeta.label}</span>
        </button>

        {/* Activity Pointer & Desk Customizer */}
        <button
          type="button"
          onClick={() => {
            setPointerDraft(me.activityPointer ?? '');
            setEditingPointer((v) => !v);
          }}
          className="rounded-xl bg-hearth-cream p-2 text-hearth-bark transition hover:bg-hearth-sand"
          title="Edit Live Activity Pointer"
        >
          <Pencil className="h-4 w-4" />
        </button>

        {/* Emoji Reaction Burst */}
        <button
          type="button"
          onClick={() => {
            setShowEmojis((v) => !v);
            setShowStates(false);
          }}
          className="rounded-xl bg-hearth-cream p-2 text-hearth-bark transition hover:bg-hearth-sand"
          title="Send Emoji Micro-Reaction"
        >
          <Smile className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onOpenDeskModal}
          className="hidden rounded-xl border border-hearth-stone px-2.5 py-2 text-xs font-semibold text-hearth-bark transition hover:bg-hearth-sand md:inline-flex"
        >
          My Desk
        </button>

        <div className="mx-1 hidden h-6 w-px bg-hearth-stone sm:block" />

        {/* Zoom / Recenter */}
        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={onZoomOut}
            className="rounded-xl p-2 text-hearth-bark hover:bg-hearth-sand"
            title="Zoom Out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRecenter}
            className="rounded-xl p-2 text-hearth-bark hover:bg-hearth-sand"
            title="Re-center on Avatar"
          >
            <Crosshair className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            className="rounded-xl p-2 text-hearth-bark hover:bg-hearth-sand"
            title="Zoom In"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
