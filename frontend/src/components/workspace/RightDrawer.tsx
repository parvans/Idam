'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Coffee,
  DoorOpen,
  Footprints,
  Headphones,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import {
  AMBIENT_SOUNDSCAPES,
  DESK_STATE_META,
  computeMemberAudioState,
} from '@hearth/shared';
import type { SpatialAudioClient } from '@/audio/SpatialAudioClient';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

interface RightDrawerProps {
  workspaceSlug: string;
  open: boolean;
  onClose: () => void;
  audioClientRef: React.MutableRefObject<SpatialAudioClient | null>;
}

type DrawerTab = 'PEOPLE' | 'ROOMS' | 'SOUNDSCAPES' | 'WATERCOOLER';

export function RightDrawer({
  workspaceSlug,
  open,
  onClose,
  audioClientRef,
}: RightDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('PEOPLE');

  const me = useWorkspaceStore((s) => s.me);
  const peers = useWorkspaceStore((s) => s.peers);
  const layout = useWorkspaceStore((s) => s.layout);
  const roomArtifacts = useWorkspaceStore((s) => s.roomArtifacts);
  const ambientSound = useWorkspaceStore((s) => s.ambientSound);
  const coffeeMatch = useWorkspaceStore((s) => s.coffeeMatch);

  const setWalkTarget = useWorkspaceStore((s) => s.setWalkTarget);
  const simulateIncomingKnock = useWorkspaceStore((s) => s.simulateIncomingKnock);
  const setAmbientSound = useWorkspaceStore((s) => s.setAmbientSound);
  const requestCoffeeMatch = useWorkspaceStore((s) => s.requestCoffeeMatch);
  const cancelCoffeeMatch = useWorkspaceStore((s) => s.cancelCoffeeMatch);

  if (!open) return null;

  const meetingRooms = layout.zones.filter((z) => z.type === 'MEETING_ROOM');

  return (
    <aside className="fixed bottom-24 right-5 top-20 z-30 flex w-80 flex-col overflow-hidden rounded-3xl border border-hearth-stone bg-white/95 shadow-dock backdrop-blur">
      {/* Header & Tabs */}
      <div className="border-b border-hearth-stone/70 px-4 pt-3.5 pb-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-hearth-ink">Studio Panel</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-hearth-bark/60 hover:bg-hearth-sand"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl bg-hearth-cream p-1 text-[11px] font-semibold">
          {(
            [
              ['PEOPLE', 'People'],
              ['ROOMS', 'Rooms'],
              ['SOUNDSCAPES', 'Lofi'],
              ['WATERCOOLER', 'Coffee'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg py-1.5 transition ${
                tab === key ? 'bg-white text-hearth-ink shadow-sm' : 'text-hearth-bark/75'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'PEOPLE' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-hearth-bark/70">
                Active Teammates ({peers.length + 1})
              </p>
              <button
                type="button"
                onClick={() => {
                  audioClientRef.current?.playGentleKnockChime();
                  simulateIncomingKnock();
                }}
                className="rounded-lg bg-hearth-sand px-2.5 py-1 text-[11px] font-semibold text-hearth-ink hover:bg-hearth-stone"
              >
                Simulate Knock
              </button>
            </div>

            {peers.map((peer) => {
              const meta = DESK_STATE_META[peer.deskState];
              const audio = computeMemberAudioState(me, peer, layout);
              return (
                <div
                  key={peer.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-hearth-stone/70 bg-hearth-cream/40 p-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: peer.avatarColor }}
                    >
                      {peer.initials}
                      <span
                        className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-white"
                        style={{ backgroundColor: meta.color }}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-hearth-ink">{peer.name}</p>
                      <p className="truncate text-[11px] text-hearth-bark/75">
                        {meta.shortLabel} •{' '}
                        {audio.reason === 'ISOLATED'
                          ? 'In room'
                          : `${Math.round(audio.gain * 100)}%`}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setWalkTarget({ x: peer.x - 56, y: peer.y })}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-semibold text-hearth-ink shadow-sm hover:bg-hearth-sand"
                    title="Walk over to teammate"
                  >
                    <Footprints className="h-3 w-3 text-hearth-ember" />
                    Walk
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'ROOMS' && (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-hearth-bark/70">
              Persistent Project Rooms
            </p>
            {meetingRooms.map((room) => {
              const occupants = [me, ...peers].filter((m) => m.currentRoomId === room.id);
              const artifact = roomArtifacts[room.id];
              const latestRecap = artifact?.recaps[0];

              return (
                <div
                  key={room.id}
                  className="space-y-2.5 rounded-2xl border border-hearth-stone bg-hearth-cream/50 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-hearth-ink">{room.name}</p>
                      <p className="text-[11px] text-hearth-bark/75">
                        {occupants.length} inside • Audio Isolated
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setWalkTarget({ x: room.x + 120, y: room.y + room.height / 2 })
                      }
                      className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-hearth-bark shadow-sm hover:bg-hearth-sand"
                    >
                      Walk In
                    </button>
                  </div>

                  {latestRecap && (
                    <div className="rounded-xl bg-white p-2.5 text-[11px] text-hearth-bark">
                      <p className="flex items-center gap-1 font-semibold text-hearth-ember">
                        <Sparkles className="h-3 w-3" />
                        Latest AI Hallway Recap
                      </p>
                      <p className="mt-1 line-clamp-2 text-hearth-bark/80">
                        {latestRecap.bullets[0]}
                      </p>
                    </div>
                  )}

                  <Link
                    href={`/workspace/${workspaceSlug}/room/${room.id}`}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-hearth-ink py-2 text-xs font-semibold text-white transition hover:opacity-90"
                  >
                    <DoorOpen className="h-3.5 w-3.5" />
                    Open Whiteboard &amp; Room View
                  </Link>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'SOUNDSCAPES' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-sky-50 p-3 text-xs text-sky-900">
              <p className="flex items-center gap-1.5 font-bold">
                <Headphones className="h-4 w-4" />
                Quiet Zone Ambient Soundscapes
              </p>
              <p className="mt-1 text-[11px] text-sky-800/80">
                Co-work with synced background ambience and independent local volume.
              </p>
            </div>

            <div className="space-y-2">
              {AMBIENT_SOUNDSCAPES.map((track) => {
                const selected = ambientSound.trackId === track.id && !ambientSound.muted;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() =>
                      setAmbientSound({
                        trackId: track.id,
                        muted: selected ? true : false,
                      })
                    }
                    className={`flex w-full items-center justify-between rounded-2xl border p-3 text-left transition ${
                      selected
                        ? 'border-hearth-sky bg-sky-50/70'
                        : 'border-hearth-stone bg-white hover:bg-hearth-cream/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg">{track.emoji}</span>
                      <div>
                        <p className="text-xs font-bold text-hearth-ink">{track.label}</p>
                        <p className="text-[11px] text-hearth-bark/70">{track.bpm}</p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-hearth-sky">
                      {selected ? 'Playing' : 'Play'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 rounded-2xl border border-hearth-stone p-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-hearth-ink">
                  <Waves className="h-3.5 w-3.5 text-hearth-sky" />
                  Local Volume
                </span>
                <button
                  type="button"
                  onClick={() => setAmbientSound({ muted: !ambientSound.muted })}
                  className="rounded-lg bg-hearth-sand px-2 py-0.5 text-[11px]"
                >
                  {ambientSound.muted ? (
                    <span className="inline-flex items-center gap-1">
                      <VolumeX className="h-3 w-3" /> Muted
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Volume2 className="h-3 w-3" /> Active
                    </span>
                  )}
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={ambientSound.volume}
                onChange={(e) => setAmbientSound({ volume: parseFloat(e.target.value) })}
                className="w-full accent-hearth-sky"
              />
            </div>
          </div>
        )}

        {tab === 'WATERCOOLER' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                <Coffee className="h-4 w-4" />
                Daily Watercooler Prompt
              </p>
              <p className="mt-2 text-xs leading-relaxed text-emerald-950">
                &ldquo;{coffeeMatch.prompt}&rdquo;
              </p>
            </div>

            <div className="rounded-2xl border border-hearth-stone bg-white p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-hearth-ink">
                <Users className="h-4 w-4 text-hearth-ember" />
                5-Minute Coffee Roulette
              </p>
              <p className="mt-1 text-[11px] text-hearth-bark/75">
                Opt in to get paired for a quick 5-minute serendipitous chat with an idle
                teammate.
              </p>

              {coffeeMatch.status === 'IDLE' && (
                <button
                  type="button"
                  onClick={requestCoffeeMatch}
                  className="mt-3 w-full rounded-xl bg-hearth-sage py-2 text-xs font-semibold text-white hover:opacity-95"
                >
                  Opt In for 5-Min Coffee Match
                </button>
              )}

              {coffeeMatch.status === 'SEARCHING' && (
                <button
                  type="button"
                  onClick={cancelCoffeeMatch}
                  className="mt-3 w-full rounded-xl bg-hearth-sand py-2 text-xs font-semibold text-hearth-ink"
                >
                  Finding an idle teammate… (Cancel)
                </button>
              )}

              {coffeeMatch.status === 'MATCHED' && (
                <div className="mt-3 space-y-2 rounded-xl bg-hearth-cream p-3 text-xs">
                  <p className="font-bold text-hearth-ink">
                    Matched with {coffeeMatch.partnerName}!
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const priya = peers.find((p) => p.id === 'bot-priya');
                        if (priya) setWalkTarget({ x: priya.x - 56, y: priya.y });
                      }}
                      className="flex-1 rounded-lg bg-hearth-ember py-1.5 font-semibold text-white"
                    >
                      Walk to Watercooler
                    </button>
                    <button
                      type="button"
                      onClick={cancelCoffeeMatch}
                      className="rounded-lg border border-hearth-stone bg-white px-2.5 py-1.5 font-semibold"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
