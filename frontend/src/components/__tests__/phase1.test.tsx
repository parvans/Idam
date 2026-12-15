import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useLocalProfileStore } from '@/store/useLocalProfileStore';
import LoginPage from '@/app/login/page';
import OnboardingPage from '@/app/onboarding/page';
import GuestInviteLobbyPage from '@/app/invite/[token]/page';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  useParams: () => ({ token: 'design-critique-2026' }),
}));

describe('Phase 1 UI flows', () => {
  beforeEach(() => {
    pushMock.mockReset();
    useLocalProfileStore.getState().resetDemo();
  });

  it('caps desk trinkets at 3 and rotates cleanly', () => {
    const store = useLocalProfileStore.getState();
    expect(store.trinkets).toEqual(['lamp', 'duck']);
    store.toggleTrinket('bonsai');
    expect(useLocalProfileStore.getState().trinkets).toEqual(['lamp', 'duck', 'bonsai']);
    store.toggleTrinket('espresso');
    expect(useLocalProfileStore.getState().trinkets).toEqual(['duck', 'bonsai', 'espresso']);
  });

  it('handles magic link submission on /login', async () => {
    render(<LoginPage />);
    const emailInput = screen.getByPlaceholderText('you@company.com');
    fireEvent.change(emailInput, { target: { value: 'maya@hearth.studio' } });
    fireEvent.click(screen.getByRole('button', { name: /send magic link/i }));
    await waitFor(() => {
      expect(screen.getByText(/magic link dispatched/i)).toBeTruthy();
    });
    expect(useLocalProfileStore.getState().isAuthenticated).toBe(true);
  });

  it('navigates onboarding from Audio Check to 30-second Desk Setup', () => {
    render(<OnboardingPage />);
    expect(screen.getByText(/check your audio devices/i)).toBeTruthy();
    expect(screen.getByText(/privacy by default/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /next: personalize desk/i }));
    expect(screen.getByText(/30-second personal desk setup/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /enter hearth studio/i }));
    expect(pushMock).toHaveBeenCalledWith('/workspace/hearth-hq');
  });

  it('renders scoped room access notice on /invite/[token]', async () => {
    render(<GuestInviteLobbyPage />);
    expect(screen.getByText(/invite: design-critique-2026/i)).toBeTruthy();
    expect(screen.getByText(/scoped room access/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /join design studio as guest/i }));
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith(
        '/workspace/hearth-hq/room/room-design-studio?guest=true&name=External%20Collaborator'
      );
    });
  });
});
