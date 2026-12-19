'use client';

import { useEffect, useRef, useState } from 'react';
import * as Y from 'yjs';
import { ExternalLink, FileText, Link2, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { PinnedLink, RoomArtifact, RoomRecap } from '@idam/shared';
import { IdamYjsProvider } from '@/adapters/yjsProvider';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

interface RoomArtifactsPanelProps {
  workspaceSlug?: string;
  roomId: string;
  userName: string;
  isGuest: boolean;
}

export function RoomArtifactsPanel({
  workspaceSlug = 'idam-hq',
  roomId,
  userName,
  isGuest,
}: RoomArtifactsPanelProps) {
  const roomArtifacts = useWorkspaceStore((s) => s.roomArtifacts);
  const updateRoomArtifact = useWorkspaceStore((s) => s.updateRoomArtifact);

  const artifact: RoomArtifact = roomArtifacts[roomId] ?? {
    roomId,
    roomName: roomId === 'room-war-room' ? 'Incident & War Room' : 'Design Studio',
    scratchpad: `# ${roomId}\n\nShared persistent room notes…`,
    pinnedLinks: [],
    recaps: [],
  };

  const [tab, setTab] = useState<'SCRATCHPAD' | 'LINKS' | 'RECAPS'>('SCRATCHPAD');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  // Local Yjs CRDT document backing the room scratchpad (syncs via WebSocket in Phase 5)
  const ydocRef = useRef<Y.Doc | null>(null);
  const [scratchText, setScratchText] = useState(artifact.scratchpad);

  useEffect(() => {
    const doc = new Y.Doc();
    const yText = doc.getText('scratchpad');
    if (artifact.scratchpad) {
      yText.insert(0, artifact.scratchpad);
    }
    ydocRef.current = doc;
    setScratchText(yText.toString());

    const observer = () => {
      const next = yText.toString();
      setScratchText(next);
      updateRoomArtifact(roomId, { scratchpad: next });
    };
    yText.observe(observer);

    const provider = new IdamYjsProvider(doc, workspaceSlug, roomId);

    return () => {
      yText.unobserve(observer);
      provider.destroy();
      doc.destroy();
      ydocRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, workspaceSlug]);

  const handleScratchChange = (nextVal: string) => {
    setScratchText(nextVal);
    if (ydocRef.current) {
      const yText = ydocRef.current.getText('scratchpad');
      ydocRef.current.transact(() => {
        yText.delete(0, yText.length);
        yText.insert(0, nextVal);
      });
    }
    updateRoomArtifact(roomId, { scratchpad: nextVal });
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkTitle.trim() || !linkUrl.trim()) return;
    const nextLink: PinnedLink = {
      id: `link-${Date.now()}`,
      title: linkTitle.trim(),
      url: linkUrl.startsWith('http') ? linkUrl.trim() : `https://${linkUrl.trim()}`,
      addedBy: userName,
      createdAt: 'Just now',
    };
    updateRoomArtifact(roomId, {
      pinnedLinks: [nextLink, ...artifact.pinnedLinks],
    });
    setLinkTitle('');
    setLinkUrl('');
  };

  const handleRemoveLink = (id: string) => {
    updateRoomArtifact(roomId, {
      pinnedLinks: artifact.pinnedLinks.filter((l) => l.id !== id),
    });
  };

  const handleGenerateMockRecap = () => {
    const recap: RoomRecap = {
      id: `recap-${Date.now()}`,
      roomId,
      createdAt: 'Just now',
      participants: [userName, 'Leo Rivera', 'Sam Okafor'],
      bullets: [
        'Reviewed multi-cursor screen annotation strokes and validated normalized coordinate mapping.',
        'Agreed to keep whiteboard + markdown scratchpad artifacts persistent across sessions.',
        'Confirmed guest invites stay scoped strictly to this room.',
      ],
      actionItems: [
        `${userName}: Verify Yjs CRDT snapshot persistence in Phase 5.`,
        'Leo: Polish room entrance animation.',
      ],
    };
    updateRoomArtifact(roomId, {
      recaps: [recap, ...artifact.recaps],
    });
  };

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-idam-stone bg-white shadow-card lg:w-88">
      <div className="border-b border-idam-stone/70 p-3">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-idam-cream p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('SCRATCHPAD')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 ${
              tab === 'SCRATCHPAD' ? 'bg-white text-idam-ink shadow-sm' : 'text-idam-bark/75'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Notes
          </button>
          <button
            type="button"
            onClick={() => setTab('LINKS')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 ${
              tab === 'LINKS' ? 'bg-white text-idam-ink shadow-sm' : 'text-idam-bark/75'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Links ({artifact.pinnedLinks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('RECAPS')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 ${
              tab === 'RECAPS' ? 'bg-white text-idam-ink shadow-sm' : 'text-idam-bark/75'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Recaps ({artifact.recaps.length})
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'SCRATCHPAD' && (
          <div className="flex h-full flex-col gap-2">
            <div className="flex items-center justify-between text-[11px] text-idam-bark/70">
              <span>Persistent Markdown Scratchpad (Yjs CRDT)</span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] text-emerald-800">
                Saved
              </span>
            </div>
            <textarea
              value={scratchText}
              onChange={(e) => handleScratchChange(e.target.value)}
              className="min-h-[280px] flex-1 resize-none rounded-xl border border-idam-stone bg-idam-cream/40 p-3 font-mono text-xs leading-relaxed text-idam-ink focus:border-idam-ember focus:outline-none"
            />
          </div>
        )}

        {tab === 'LINKS' && (
          <div className="space-y-4">
            <form onSubmit={handleAddLink} className="space-y-2 rounded-xl bg-idam-cream/60 p-3">
              <input
                type="text"
                required
                placeholder="Link title (e.g. Q3 Figma)"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                className="w-full rounded-lg border border-idam-stone bg-white px-2.5 py-1.5 text-xs focus:border-idam-ember focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="https://..."
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  className="flex-1 rounded-lg border border-idam-stone bg-white px-2.5 py-1.5 text-xs focus:border-idam-ember focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-idam-ink px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Pin
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {artifact.pinnedLinks.map((link) => (
                <div
                  key={link.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-idam-stone/80 p-3"
                >
                  <div className="min-w-0">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-idam-sky hover:underline"
                    >
                      <span className="truncate">{link.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                    <p className="mt-0.5 text-[11px] text-idam-bark/70">
                      Pinned by {link.addedBy} • {link.createdAt}
                    </p>
                  </div>
                  {!isGuest && (
                    <button
                      type="button"
                      onClick={() => handleRemoveLink(link.id)}
                      className="rounded p-1 text-idam-bark/50 hover:bg-idam-sand hover:text-idam-rose"
                      aria-label={`Remove ${link.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'RECAPS' && (
          <div className="space-y-3">
            {!isGuest && (
              <button
                type="button"
                onClick={handleGenerateMockRecap}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-idam-ember/10 py-2 text-xs font-semibold text-idam-ember transition hover:bg-idam-ember/20"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Simulate AI Hallway Recap
              </button>
            )}

            {artifact.recaps.length === 0 ? (
              <p className="rounded-xl bg-idam-cream p-4 text-center text-xs text-idam-bark/75">
                No hallway recaps captured in this room yet. Toggle &ldquo;Capture Recap&rdquo; in
                the top bar during a huddle.
              </p>
            ) : (
              artifact.recaps.map((recap) => (
                <div
                  key={recap.id}
                  className="space-y-2 rounded-2xl border border-idam-stone bg-idam-cream/40 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-idam-bark/75">
                    <span className="inline-flex items-center gap-1 text-idam-ember">
                      <Sparkles className="h-3 w-3" />
                      AI Hallway Recap
                    </span>
                    <span>{recap.createdAt}</span>
                  </div>
                  <ul className="list-disc space-y-1 pl-4 text-idam-ink">
                    {recap.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                  {recap.actionItems.length > 0 && (
                    <div className="rounded-xl bg-white p-2.5 text-[11px]">
                      <p className="font-bold text-idam-ink">Action Items</p>
                      {recap.actionItems.map((a, i) => (
                        <p key={i} className="mt-0.5 text-idam-bark/85">
                          • {a}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
