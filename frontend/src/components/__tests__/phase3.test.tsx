import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { RoomArtifactsPanel } from '@/components/room/RoomArtifactsPanel';
import { SpaceBuilderEditor } from '@/components/settings/SpaceBuilderEditor';
import FocusedRoomPage from '@/app/workspace/[slug]/room/[roomId]/page';
import WorkspaceSettingsPage from '@/app/workspace/[slug]/settings/page';

let mockSearch = new URLSearchParams();

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'hearth-hq', roomId: 'room-design-studio' }),
  useSearchParams: () => mockSearch,
}));

vi.mock('@/components/room/TldrawCanvas', () => ({
  TldrawCanvas: ({ roomId }: { roomId: string }) => (
    <div data-testid="tldraw-mock">Tldraw Canvas ({roomId})</div>
  ),
}));

describe('Phase 3 Collaboration Room & Settings UI', () => {
  it('updates Yjs-backed scratchpad, pins links, and generates AI Hallway Recap', () => {
    render(
      <RoomArtifactsPanel
        roomId="room-design-studio"
        userName="Alex Morgan"
        isGuest={false}
      />
    );

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: '# Updated Sprint Notes' } });
    expect(
      useWorkspaceStore.getState().roomArtifacts['room-design-studio'].scratchpad
    ).toBe('# Updated Sprint Notes');

    fireEvent.click(screen.getByRole('button', { name: /links/i }));
    fireEvent.change(screen.getByPlaceholderText(/link title/i), {
      target: { value: 'Architecture Spec' },
    });
    fireEvent.change(screen.getByPlaceholderText('https://...'), {
      target: { value: 'https://hearth.dev/spec' },
    });
    fireEvent.click(screen.getByRole('button', { name: /pin/i }));
    expect(screen.getByText('Architecture Spec')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /recaps/i }));
    fireEvent.click(screen.getByRole('button', { name: /simulate ai hallway recap/i }));
    expect(screen.getAllByText(/ai hallway recap/i).length).toBeGreaterThanOrEqual(2);
  });

  it('enforces Guest Lock Mode on /workspace/[slug]/room/[roomId]?guest=true', () => {
    mockSearch = new URLSearchParams('guest=true&name=External%20Designer');
    render(<FocusedRoomPage />);

    expect(screen.getByText(/guest pass • scoped to design studio/i)).toBeTruthy();
    expect(screen.queryByText(/back to office floor/i)).toBeNull();

    // Switch to multi-cursor screen annotation view
    fireEvent.click(screen.getByRole('button', { name: /screen & multi-cursor annotate/i }));
    expect(screen.getByRole('button', { name: /fading laser/i })).toBeTruthy();
    mockSearch = new URLSearchParams();
  });

  it('adds zones in SpaceBuilderEditor and persists updated layout to store', () => {
    const beforeZones = useWorkspaceStore.getState().layout.zones.length;
    render(<SpaceBuilderEditor />);

    fireEvent.click(screen.getByRole('button', { name: /huddle mat/i }));
    fireEvent.click(screen.getByRole('button', { name: /save floorplan/i }));

    expect(useWorkspaceStore.getState().layout.zones.length).toBe(beforeZones + 1);
  });

  it('switches settings tabs and generates scoped guest invite URLs', () => {
    render(<WorkspaceSettingsPage />);
    fireEvent.click(screen.getByRole('button', { name: /roles & guest invites/i }));
    expect(screen.getByText(/one-click guest invite link/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /generate temporary guest link/i }));
    expect(screen.getByText(/\/invite\/guest-/i)).toBeTruthy();
  });
});
