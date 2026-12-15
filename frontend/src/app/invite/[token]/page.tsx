'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowRight, Lock, ShieldAlert, Sparkles } from 'lucide-react';
import { AudioDeviceCheck } from '@/components/audio/AudioDeviceCheck';
import { hearthApi } from '@/adapters/apiClient';

export default function GuestInviteLobbyPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token ?? 'guest-pass';

  const [guestName, setGuestName] = useState('External Collaborator');
  const [micId, setMicId] = useState('default');
  const [speakerId, setSpeakerId] = useState('default');

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const display = guestName.trim() || 'Guest';
    const exchanged = await hearthApi.exchangeGuestInvite(token, display);
    const targetSlug = exchanged?.invite.workspaceSlug ?? 'hearth-hq';
    const targetRoom = exchanged?.invite.roomId ?? 'room-design-studio';
    const encodedName = encodeURIComponent(display);
    router.push(`/workspace/${targetSlug}/room/${targetRoom}?guest=true&name=${encodedName}`);
  };

  return (
    <div className="min-h-screen bg-hearth-cream px-4 py-10">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-hearth-ember text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-lg font-bold text-hearth-ink">Hearth Guest Lobby</span>
          </Link>
          <span className="rounded-full border border-hearth-stone bg-white px-3 py-1 font-mono text-xs text-hearth-bark">
            Invite: {token}
          </span>
        </div>

        <form
          onSubmit={handleJoinRoom}
          className="space-y-6 rounded-3xl border border-hearth-stone bg-white p-7 shadow-dock"
        >
          <div className="flex items-start justify-between gap-4 border-b border-hearth-stone/70 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-hearth-ember">
                One-Click Guest Pass
              </p>
              <h1 className="mt-1 text-2xl font-bold text-hearth-ink">
                Design Studio — Hearth Studio HQ
              </h1>
              <p className="mt-1 text-sm text-hearth-bark/80">
                No account needed. Check your audio below and jump straight into the room.
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-hearth-amber/15 text-hearth-amber">
              <Lock className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-hearth-amber/30 bg-hearth-amber/10 p-3.5 text-xs text-hearth-bark">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-hearth-amber" />
            <div>
              <p className="font-semibold text-hearth-ink">Scoped Room Access</p>
              <p className="mt-0.5">
                As an external guest, you will enter <strong>Design Studio</strong> directly.
                Floorplan roaming, private rooms, and team-wide directories remain hidden.
              </p>
            </div>
          </div>

          <label className="block space-y-1.5 text-xs font-medium text-hearth-bark">
            <span>Your Display Name</span>
            <input
              type="text"
              required
              maxLength={40}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="w-full rounded-xl border border-hearth-stone px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:outline-none"
            />
          </label>

          <AudioDeviceCheck
            selectedMicId={micId}
            selectedSpeakerId={speakerId}
            onMicChange={setMicId}
            onSpeakerChange={setSpeakerId}
          />

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-hearth-ember px-5 py-3 text-sm font-semibold text-white shadow-card transition hover:opacity-95"
          >
            Join Design Studio as Guest
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
