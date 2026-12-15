'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Copy,
  GitBranch,
  LayoutGrid,
  Link2,
  MessageSquare,
  Music,
  Plug,
  Users,
} from 'lucide-react';
import type { UserRole } from '@hearth/shared';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { SpaceBuilderEditor } from '@/components/settings/SpaceBuilderEditor';

type SettingsTab = 'BUILDER' | 'MEMBERS' | 'INTEGRATIONS';

export default function WorkspaceSettingsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? 'hearth-hq';

  const layout = useWorkspaceStore((s) => s.layout);
  const me = useWorkspaceStore((s) => s.me);
  const peers = useWorkspaceStore((s) => s.peers);
  const toggleMyDndShield = useWorkspaceStore((s) => s.toggleMyDndShield);
  const toggleMySpotify = useWorkspaceStore((s) => s.toggleMySpotify);

  const [tab, setTab] = useState<SettingsTab>('BUILDER');
  const [roles, setRoles] = useState<Record<string, UserRole>>(() => {
    const initial: Record<string, UserRole> = { [me.id]: 'OWNER' };
    peers.forEach((p) => {
      initial[p.id] = p.role;
    });
    return initial;
  });

  const [inviteRoomId, setInviteRoomId] = useState('room-design-studio');
  const [generatedToken, setGeneratedToken] = useState('design-critique-2026');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const [calendarConnected, setCalendarConnected] = useState(true);
  const [outlookConnected, setOutlookConnected] = useState(false);
  const [slackConnected, setSlackConnected] = useState(true);
  const [githubConnected, setGithubConnected] = useState(true);

  const meetingRooms = layout.zones.filter((z) => z.type === 'MEETING_ROOM');
  const invitePath = `/invite/${generatedToken}`;

  const handleCopyInvite = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(`${window.location.origin}${invitePath}`);
    }
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  return (
    <div className="min-h-screen bg-hearth-cream text-hearth-ink">
      <header className="border-b border-hearth-stone bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href={`/workspace/${slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-hearth-stone bg-hearth-cream px-3 py-1.5 text-xs font-semibold text-hearth-ink hover:bg-hearth-sand"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Studio
            </Link>
            <div>
              <h1 className="text-lg font-bold text-hearth-ink">
                {layout.name} — Space Builder &amp; Settings
              </h1>
              <p className="text-xs text-hearth-bark/75">
                Customize your office layout, manage permissions, and wire integrations.
              </p>
            </div>
          </div>

          <div className="flex gap-1 rounded-xl bg-hearth-cream p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('BUILDER')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                tab === 'BUILDER' ? 'bg-white text-hearth-ink shadow-sm' : 'text-hearth-bark/75'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Space Builder
            </button>
            <button
              type="button"
              onClick={() => setTab('MEMBERS')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                tab === 'MEMBERS' ? 'bg-white text-hearth-ink shadow-sm' : 'text-hearth-bark/75'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Roles &amp; Guest Invites
            </button>
            <button
              type="button"
              onClick={() => setTab('INTEGRATIONS')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                tab === 'INTEGRATIONS'
                  ? 'bg-white text-hearth-ink shadow-sm'
                  : 'text-hearth-bark/75'
              }`}
            >
              <Plug className="h-3.5 w-3.5" />
              Integrations
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-6">
        {tab === 'BUILDER' && <SpaceBuilderEditor />}

        {tab === 'MEMBERS' && (
          <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <div className="rounded-3xl border border-hearth-stone bg-white p-6 shadow-card">
              <h2 className="text-base font-bold text-hearth-ink">Workspace Member Roles</h2>
              <p className="mt-1 text-xs text-hearth-bark/75">
                Owners can edit the floorplan &amp; integrations. Members roam freely.
              </p>

              <div className="mt-4 divide-y divide-hearth-stone/60">
                {[me, ...peers].map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-full font-bold text-white"
                        style={{ backgroundColor: member.avatarColor }}
                      >
                        {member.initials}
                      </div>
                      <div>
                        <p className="font-bold text-hearth-ink">
                          {member.name} {member.id === me.id ? '(You)' : ''}
                        </p>
                        <p className="text-hearth-bark/75">{member.title}</p>
                      </div>
                    </div>

                    <select
                      value={roles[member.id] ?? member.role}
                      onChange={(e) =>
                        setRoles((prev) => ({
                          ...prev,
                          [member.id]: e.target.value as UserRole,
                        }))
                      }
                      className="rounded-xl border border-hearth-stone bg-hearth-cream/50 px-3 py-1.5 font-semibold text-hearth-ink"
                    >
                      <option value="OWNER">Owner / Admin</option>
                      <option value="MEMBER">Member</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4 rounded-3xl border border-hearth-stone bg-white p-6 shadow-card">
              <h2 className="flex items-center gap-2 text-base font-bold text-hearth-ink">
                <Link2 className="h-4 w-4 text-hearth-ember" />
                One-Click Guest Invite Link
              </h2>
              <p className="text-xs text-hearth-bark/80">
                External guests enter only the chosen Meeting Room and cannot roam the studio
                floorplan.
              </p>

              <label className="block space-y-1 text-xs font-medium text-hearth-bark">
                <span>Authorized Room</span>
                <select
                  value={inviteRoomId}
                  onChange={(e) => setInviteRoomId(e.target.value)}
                  className="w-full rounded-xl border border-hearth-stone px-3 py-2 text-sm"
                >
                  {meetingRooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() =>
                  setGeneratedToken(`guest-${inviteRoomId.replace('room-', '')}-${Date.now().toString().slice(-4)}`)
                }
                className="w-full rounded-xl bg-hearth-ink py-2 text-xs font-semibold text-white"
              >
                Generate Temporary Guest Link
              </button>

              <div className="space-y-2 rounded-2xl border border-hearth-stone bg-hearth-cream/70 p-3 text-xs">
                <p className="font-mono break-all text-hearth-ink">{invitePath}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-hearth-stone bg-white py-1.5 font-semibold"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedInvite ? 'Copied!' : 'Copy Link'}
                  </button>
                  <Link
                    href={invitePath}
                    className="inline-flex flex-1 items-center justify-center rounded-xl bg-hearth-ember py-1.5 font-semibold text-white"
                  >
                    Preview Lobby
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'INTEGRATIONS' && (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-3xl border border-hearth-stone bg-white p-6 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-hearth-ink">
                      Google &amp; Outlook Calendar DND Shield
                    </h3>
                    <p className="text-xs text-hearth-bark/75">
                      Automatically shield your desk during external calls &amp; focus blocks.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-2xl bg-hearth-cream/70 px-3.5 py-2.5">
                  <span className="font-semibold">Google Calendar (2-way sync)</span>
                  <button
                    type="button"
                    onClick={() => setCalendarConnected((v) => !v)}
                    className={`rounded-lg px-3 py-1 font-semibold ${
                      calendarConnected
                        ? 'bg-hearth-sage text-white'
                        : 'bg-white text-hearth-bark border border-hearth-stone'
                    }`}
                  >
                    {calendarConnected ? 'Connected' : 'Connect'}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-hearth-cream/70 px-3.5 py-2.5">
                  <span className="font-semibold">Microsoft Outlook Calendar</span>
                  <button
                    type="button"
                    onClick={() => setOutlookConnected((v) => !v)}
                    className={`rounded-lg px-3 py-1 font-semibold ${
                      outlookConnected
                        ? 'bg-hearth-sage text-white'
                        : 'bg-white text-hearth-bark border border-hearth-stone'
                    }`}
                  >
                    {outlookConnected ? 'Connected' : 'Connect'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={toggleMyDndShield}
                  className="w-full rounded-xl border border-hearth-amber/40 bg-hearth-amber/10 py-2 font-semibold text-hearth-ink"
                >
                  {me.dndShield?.active
                    ? 'Clear Simulated Calendar DND Shield'
                    : 'Test Calendar DND Shield on My Desk'}
                </button>
              </div>
            </div>

            <div className="space-y-4 rounded-3xl border border-hearth-stone bg-white p-6 shadow-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-hearth-ink">Slack Hallway Recaps</h3>
                    <p className="text-xs text-hearth-bark/75">
                      Post 3-bullet AI summaries to #hearth-recaps
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSlackConnected((v) => !v)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    slackConnected
                      ? 'bg-hearth-sage text-white'
                      : 'border border-hearth-stone bg-white text-hearth-bark'
                  }`}
                >
                  {slackConnected ? 'Connected' : 'Connect'}
                </button>
              </div>

              <div className="flex items-center justify-between border-t border-hearth-stone/60 pt-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
                    <GitBranch className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-hearth-ink">GitHub PR Pinned Cards</h3>
                    <p className="text-xs text-hearth-bark/75">
                      Auto-hydrate PR status inside room pinned links
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGithubConnected((v) => !v)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    githubConnected
                      ? 'bg-hearth-sage text-white'
                      : 'border border-hearth-stone bg-white text-hearth-bark'
                  }`}
                >
                  {githubConnected ? 'Connected' : 'Connect'}
                </button>
              </div>

              <div className="flex items-center justify-between border-t border-hearth-stone/60 pt-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-100 text-green-800">
                    <Music className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-hearth-ink">
                      Spotify &ldquo;Now Playing&rdquo; Badge
                    </h3>
                    <p className="text-xs text-hearth-bark/75">
                      Show your current focus track under your avatar
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleMySpotify}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    me.spotifyTrack
                      ? 'bg-hearth-sage text-white'
                      : 'border border-hearth-stone bg-white text-hearth-bark'
                  }`}
                >
                  {me.spotifyTrack ? 'Badge On' : 'Enable'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
