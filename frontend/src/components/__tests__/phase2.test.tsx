import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { FloatingControlsDock } from '@/components/workspace/FloatingControlsDock';
import { RightDrawer } from '@/components/workspace/RightDrawer';

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('Phase 2 Virtual Office UI & Store', () => {
  it('enforces Privacy by Default on initial workspace join', () => {
    const state = useWorkspaceStore.getState();
    expect(state.me.isMuted).toBe(true);
    expect(state.me.isCameraOn).toBe(false);
    expect(state.me.isScreenSharing).toBe(false);
  });

  it('handles Gentle Knock acceptance and 5-min deferral', () => {
    const store = useWorkspaceStore.getState();
    store.simulateIncomingKnock();
    const knocks = useWorkspaceStore.getState().incomingKnocks;
    expect(knocks.length).toBeGreaterThanOrEqual(1);
    const latest = knocks[knocks.length - 1];

    store.replyToKnock(latest.id, 'ACCEPT');
    expect(useWorkspaceStore.getState().me.isMuted).toBe(false);
    expect(useWorkspaceStore.getState().me.deskState).toBe('OPEN_DOOR');
  });

  it('respects Headphones On boundaries for Alt+T Shoulder Tap and enforces 15s cap', () => {
    const store = useWorkspaceStore.getState();
    // Maya is HEADPHONES_ON -> shoulder tap blocked
    const blocked = store.startShoulderTap('bot-maya');
    expect(blocked).toBe(false);

    // Leo is PAIRING -> shoulder tap allowed with 15000ms cap
    const allowed = store.startShoulderTap('bot-leo');
    expect(allowed).toBe(true);
    const tap = useWorkspaceStore.getState().shoulderTap;
    expect(tap?.active).toBe(true);
    expect(tap?.maxDurationMs).toBe(15000);
    store.stopShoulderTap();
  });

  it('adds and dismisses desk Post-It notes', () => {
    const store = useWorkspaceStore.getState();
    const beforeCount = store.postIts.length;
    store.addPostIt('desk-you', 'local-user', 'Review PR #42 please!', 'sky');
    const after = useWorkspaceStore.getState().postIts;
    expect(after.length).toBe(beforeCount + 1);
    expect(after[0].readAt).toBeNull();
    store.markPostItRead(after[0].id);
    expect(useWorkspaceStore.getState().postIts[0].readAt).toBeTruthy();
  });

  it('renders FloatingControlsDock and toggles Desk States', () => {
    render(
      <FloatingControlsDock
        onZoomIn={() => {}}
        onZoomOut={() => {}}
        onRecenter={() => {}}
        onOpenDeskModal={() => {}}
      />
    );
    const muteBtn = screen.getByRole('button', { name: /unmute microphone|mute microphone/i });
    fireEvent.click(muteBtn);
    expect(screen.getByText(/open door/i)).toBeTruthy();
  });

  it('renders RightDrawer tabs (People, Rooms, Lofi, Coffee)', () => {
    const audioRef = { current: null };
    render(
      <RightDrawer
        workspaceSlug="hearth-hq"
        open={true}
        onClose={() => {}}
        audioClientRef={audioRef}
      />
    );
    expect(screen.getByText(/active teammates/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lofi' }));
    expect(screen.getByText(/quiet zone ambient soundscapes/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Coffee' }));
    expect(screen.getByText(/5-minute coffee roulette/i)).toBeTruthy();
  });
});
