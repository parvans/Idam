'use client';

import { useState } from 'react';
import { Calendar, Music, Shield, StickyNote, X } from 'lucide-react';
import { DESK_TRINKETS, type PostItNote } from '@hearth/shared';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

const NOTE_COLORS: Record<PostItNote['color'], string> = {
  amber: 'bg-amber-100 border-amber-300 text-amber-950',
  mint: 'bg-emerald-100 border-emerald-300 text-emerald-950',
  sky: 'bg-sky-100 border-sky-300 text-sky-950',
  rose: 'bg-rose-100 border-rose-300 text-rose-950',
};

interface PostItAndDeskModalProps {
  postItTarget: { deskId: string; recipientId: string; recipientName: string } | null;
  onClosePostIt: () => void;
  deskModalOpen: boolean;
  onCloseDeskModal: () => void;
}

export function PostItAndDeskModal({
  postItTarget,
  onClosePostIt,
  deskModalOpen,
  onCloseDeskModal,
}: PostItAndDeskModalProps) {
  const me = useWorkspaceStore((s) => s.me);
  const postIts = useWorkspaceStore((s) => s.postIts);
  const addPostIt = useWorkspaceStore((s) => s.addPostIt);
  const markPostItRead = useWorkspaceStore((s) => s.markPostItRead);
  const setMyTrinkets = useWorkspaceStore((s) => s.setMyTrinkets);
  const toggleMyDndShield = useWorkspaceStore((s) => s.toggleMyDndShield);
  const toggleMySpotify = useWorkspaceStore((s) => s.toggleMySpotify);

  const [message, setMessage] = useState('');
  const [color, setColor] = useState<PostItNote['color']>('amber');
  const [quoteDraft, setQuoteDraft] = useState(me.statusQuote ?? '');
  const [trinketsDraft, setTrinketsDraft] = useState<string[]>(me.trinkets);
  const [showInbox, setShowInbox] = useState(true);

  const myUnreadNotes = postIts.filter(
    (n) => n.recipientId === me.id && !n.readAt
  );

  const toggleTrinket = (id: string) => {
    setTrinketsDraft((prev) => {
      if (prev.includes(id)) return prev.filter((t) => t !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  return (
    <>
      {/* Greeting Post-It Stack on Login / Desk Arrival */}
      {showInbox && myUnreadNotes.length > 0 && (
        <div className="fixed left-5 top-20 z-30 w-72 space-y-2">
          <div className="flex items-center justify-between rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-hearth-ink shadow-card">
            <span className="inline-flex items-center gap-1.5">
              <StickyNote className="h-3.5 w-3.5 text-hearth-amber" />
              Desk Post-Its ({myUnreadNotes.length} new)
            </span>
            <button
              type="button"
              onClick={() => setShowInbox(false)}
              className="text-hearth-bark/60 hover:text-hearth-ink"
            >
              Hide
            </button>
          </div>

          {myUnreadNotes.slice(0, 2).map((note) => (
            <div
              key={note.id}
              className={`rounded-2xl border p-3.5 shadow-card ${NOTE_COLORS[note.color]}`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span>From {note.authorName}</span>
                <span className="opacity-70">{note.createdAt}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed">{note.message}</p>
              <button
                type="button"
                onClick={() => markPostItRead(note.id)}
                className="mt-2.5 rounded-lg bg-white/75 px-2.5 py-1 text-[11px] font-semibold hover:bg-white"
              >
                Got it • Dismiss
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Leave a Post-It Composer Modal */}
      {postItTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-hearth-ink/35 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!message.trim()) return;
              addPostIt(
                postItTarget.deskId,
                postItTarget.recipientId,
                message.trim(),
                color
              );
              setMessage('');
              onClosePostIt();
            }}
            className="w-full max-w-md space-y-4 rounded-3xl border border-hearth-stone bg-white p-6 shadow-dock"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-hearth-ink">
                Stick a Post-It on {postItTarget.recipientName}&apos;s Desk
              </h3>
              <button
                type="button"
                onClick={onClosePostIt}
                className="rounded-lg p-1 text-hearth-bark/60 hover:bg-hearth-sand"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-2">
              {(['amber', 'mint', 'sky', 'rose'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold capitalize ${
                    NOTE_COLORS[c]
                  } ${color === c ? 'ring-2 ring-hearth-ink' : 'opacity-70'}`}
                >
                  {c}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              required
              maxLength={180}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Leave a warm async note for when they return..."
              className={`w-full rounded-2xl border p-3.5 text-sm focus:outline-none ${NOTE_COLORS[color]}`}
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClosePostIt}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-hearth-bark hover:bg-hearth-sand"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-hearth-ember px-4 py-2 text-xs font-semibold text-white"
              >
                Stick Post-It
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Personal Desk & Presence Customizer Modal */}
      {deskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-hearth-ink/35 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg space-y-5 rounded-3xl border border-hearth-stone bg-white p-6 shadow-dock">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-hearth-ink">
                Customize Your Desk &amp; Presence
              </h3>
              <button
                type="button"
                onClick={onCloseDeskModal}
                className="rounded-lg p-1 text-hearth-bark/60 hover:bg-hearth-sand"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="block space-y-1 text-xs font-medium text-hearth-bark">
              <span>Desk Status Quote</span>
              <input
                type="text"
                maxLength={50}
                value={quoteDraft}
                onChange={(e) => setQuoteDraft(e.target.value)}
                className="w-full rounded-xl border border-hearth-stone px-3 py-2 text-sm text-hearth-ink focus:border-hearth-ember focus:outline-none"
              />
            </label>

            <div>
              <p className="mb-2 text-xs font-medium text-hearth-bark">
                Desk Trinkets (up to 3)
              </p>
              <div className="flex flex-wrap gap-2">
                {DESK_TRINKETS.map((t) => {
                  const selected = trinketsDraft.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTrinket(t.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium ${
                        selected
                          ? 'border-hearth-ember bg-hearth-ember/10 text-hearth-ink'
                          : 'border-hearth-stone bg-white text-hearth-bark'
                      }`}
                    >
                      <span>{t.emoji}</span>
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={toggleMyDndShield}
                className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left text-xs transition ${
                  me.dndShield?.active
                    ? 'border-hearth-amber bg-hearth-amber/15 text-hearth-ink'
                    : 'border-hearth-stone hover:bg-hearth-cream'
                }`}
              >
                <Calendar className="h-4 w-4 shrink-0 text-hearth-amber" />
                <div>
                  <p className="font-bold">Calendar DND Shield</p>
                  <p className="text-[11px] text-hearth-bark/75">
                    {me.dndShield?.active ? 'Active around desk' : 'Click to simulate block'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={toggleMySpotify}
                className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left text-xs transition ${
                  me.spotifyTrack
                    ? 'border-hearth-sage bg-hearth-sage/10 text-hearth-ink'
                    : 'border-hearth-stone hover:bg-hearth-cream'
                }`}
              >
                <Music className="h-4 w-4 shrink-0 text-hearth-sage" />
                <div>
                  <p className="font-bold">Spotify Now Playing</p>
                  <p className="text-[11px] text-hearth-bark/75">
                    {me.spotifyTrack ? `${me.spotifyTrack.title}` : 'Badge off'}
                  </p>
                </div>
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1 text-[11px] text-hearth-bark/70">
                <Shield className="h-3.5 w-3.5 text-hearth-sage" />
                Changes sync to your studio desk
              </span>
              <button
                type="button"
                onClick={() => {
                  setMyTrinkets(trinketsDraft, quoteDraft);
                  onCloseDeskModal();
                }}
                className="rounded-xl bg-hearth-ember px-5 py-2 text-xs font-semibold text-white"
              >
                Save Desk
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
