'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { DESK_STATE_META, DESK_TRINKETS, type DeskState } from '@idam/shared';
import { AudioDeviceCheck } from '@/components/audio/AudioDeviceCheck';
import { useLocalProfileStore } from '@/store/useLocalProfileStore';

const AVATAR_SWATCHES = ['#e0643b', '#2563eb', '#059669', '#d97706', '#7c3aed', '#e11d48'];

export default function OnboardingPage() {
  const router = useRouter();
  const profile = useLocalProfileStore();
  const [step, setStep] = useState<1 | 2>(1);

  const handleFinish = () => {
    profile.setProfile({ isAuthenticated: true, onboarded: true });
    router.push('/workspace/idam-hq');
  };

  const initials =
    profile.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join('') || 'ME';

  return (
    <div className="min-h-screen bg-idam-cream px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-idam-bark/80 hover:text-idam-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <span
              className={`rounded-full px-3 py-1 ${
                step === 1 ? 'bg-idam-ink text-white' : 'bg-idam-sage/20 text-idam-sage'
              }`}
            >
              1. Audio Check
            </span>
            <span
              className={`rounded-full px-3 py-1 ${
                step === 2 ? 'bg-idam-ink text-white' : 'bg-idam-sand text-idam-bark/70'
              }`}
            >
              2. Desk Setup
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-idam-stone bg-white p-7 shadow-dock">
          {step === 1 ? (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-idam-ink">Check your audio devices</h1>
                <p className="mt-1 text-sm text-idam-bark/80">
                  Takes 10 seconds. Your microphone stays muted until you unmute inside Idam.
                </p>
              </div>

              <AudioDeviceCheck
                selectedMicId={profile.preferredMicId}
                selectedSpeakerId={profile.preferredSpeakerId}
                onMicChange={(preferredMicId) => profile.setProfile({ preferredMicId })}
                onSpeakerChange={(preferredSpeakerId) => profile.setProfile({ preferredSpeakerId })}
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 rounded-xl bg-idam-ember px-5 py-2.5 text-sm font-semibold text-white shadow-card transition hover:opacity-95"
                >
                  Next: Personalize Desk
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-idam-ink">
                  30-second personal desk setup
                </h1>
                <p className="mt-1 text-sm text-idam-bark/80">
                  Choose how teammates see your availability and decorate your desk.
                </p>
              </div>

              {/* Live Preview Card */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-idam-stone bg-idam-cream/65 p-4">
                <div className="flex items-center gap-3.5">
                  <div className="relative flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm"
                    style={{ backgroundColor: profile.avatarColor }}
                  >
                    {initials}
                    <span
                      className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white"
                      style={{ backgroundColor: DESK_STATE_META[profile.deskState].color }}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-idam-ink">{profile.name || 'Alex Morgan'}</p>
                    <p className="text-xs text-idam-bark/75">
                      {profile.title} • {DESK_STATE_META[profile.deskState].label}
                    </p>
                    {profile.activityPointer && (
                      <p className="mt-0.5 text-[11px] font-medium text-idam-ember">
                        &ldquo;{profile.activityPointer}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-lg shadow-sm">
                  {profile.trinkets.map((id) => {
                    const item = DESK_TRINKETS.find((t) => t.id === id);
                    return item ? (
                      <span key={id} title={item.label}>
                        {item.emoji}
                      </span>
                    ) : null;
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1 text-xs font-medium text-idam-bark">
                  <span>Display Name</span>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => profile.setProfile({ name: e.target.value })}
                    className="w-full rounded-xl border border-idam-stone px-3 py-2 text-sm text-idam-ink focus:border-idam-ember focus:outline-none"
                  />
                </label>

                <label className="block space-y-1 text-xs font-medium text-idam-bark">
                  <span>Role / Title</span>
                  <input
                    type="text"
                    value={profile.title}
                    onChange={(e) => profile.setProfile({ title: e.target.value })}
                    className="w-full rounded-xl border border-idam-stone px-3 py-2 text-sm text-idam-ink focus:border-idam-ember focus:outline-none"
                  />
                </label>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-idam-bark">Avatar Color</p>
                <div className="flex gap-2.5">
                  {AVATAR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => profile.setProfile({ avatarColor: swatch })}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-white transition hover:scale-105"
                      style={{ backgroundColor: swatch }}
                      aria-label={`Select color ${swatch}`}
                    >
                      {profile.avatarColor === swatch && <Check className="h-4 w-4" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-idam-bark">Initial Desk State</p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {(Object.keys(DESK_STATE_META) as DeskState[]).map((stateKey) => {
                    const meta = DESK_STATE_META[stateKey];
                    const selected = profile.deskState === stateKey;
                    return (
                      <button
                        key={stateKey}
                        type="button"
                        onClick={() => profile.setProfile({ deskState: stateKey })}
                        className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                          selected
                            ? 'border-idam-ember bg-idam-ember/5'
                            : 'border-idam-stone hover:bg-idam-cream/60'
                        }`}
                      >
                        <span
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        <div>
                          <p className="text-xs font-bold text-idam-ink">{meta.label}</p>
                          <p className="text-[11px] text-idam-bark/75">{meta.description}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1 text-xs font-medium text-idam-bark">
                <span>Live Activity Pointer (optional)</span>
                <input
                  type="text"
                  maxLength={60}
                  value={profile.activityPointer}
                  onChange={(e) => profile.setProfile({ activityPointer: e.target.value })}
                  placeholder="e.g. Reviewing Q3 Figma or Debugging Auth"
                  className="w-full rounded-xl border border-idam-stone px-3 py-2 text-sm text-idam-ink focus:border-idam-ember focus:outline-none"
                />
              </label>

              <div>
                <p className="mb-2 text-xs font-medium text-idam-bark">
                  Desk Trinkets (pick up to 3)
                </p>
                <div className="flex flex-wrap gap-2">
                  {DESK_TRINKETS.map((trinket) => {
                    const active = profile.trinkets.includes(trinket.id);
                    return (
                      <button
                        key={trinket.id}
                        type="button"
                        onClick={() => profile.toggleTrinket(trinket.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'border-idam-ember bg-idam-ember/10 text-idam-ink'
                            : 'border-idam-stone bg-white text-idam-bark/80 hover:bg-idam-cream'
                        }`}
                      >
                        <span>{trinket.emoji}</span>
                        <span>{trinket.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-idam-bark hover:bg-idam-sand"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="inline-flex items-center gap-2 rounded-xl bg-idam-ember px-5 py-2.5 text-sm font-semibold text-white shadow-card transition hover:opacity-95"
                >
                  <Sparkles className="h-4 w-4" />
                  Enter Idam Studio
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
