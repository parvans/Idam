'use client';

import type { FloorplanLayout, PinnedLink, PostItNote, RoomArtifact, UserRole } from '@idam/shared';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';
const TOKEN_STORAGE_KEY = 'idam-session-jwt-v1';

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredAuthToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (!API_BASE) return null;
  const token = getStoredAuthToken();
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const idamApi = {
  isConfigured: () => Boolean(API_BASE),

  async loginMagicLink(email: string, name?: string) {
    const data = await requestJson<{ token: string; workspaceSlug: string }>(
      '/api/auth/magic-link',
      {
        method: 'POST',
        body: JSON.stringify({ email, name }),
      }
    );
    if (data?.token) setStoredAuthToken(data.token);
    return data;
  },

  async loginDemo() {
    const data = await requestJson<{ token: string; workspaceSlug: string }>(
      '/api/auth/demo',
      { method: 'POST' }
    );
    if (data?.token) setStoredAuthToken(data.token);
    return data;
  },

  async exchangeGuestInvite(token: string, guestName: string) {
    const data = await requestJson<{
      token: string;
      invite: { workspaceSlug: string; roomId: string; roomName: string };
    }>(`/api/invites/${encodeURIComponent(token)}/exchange`, {
      method: 'POST',
      body: JSON.stringify({ guestName }),
    });
    if (data?.token) setStoredAuthToken(data.token);
    return data;
  },

  async fetchWorkspace(slug: string) {
    return requestJson<{
      slug: string;
      name: string;
      layout: FloorplanLayout;
      postIts: PostItNote[];
    }>(`/api/workspaces/${encodeURIComponent(slug)}`);
  },

  async saveLayout(slug: string, layout: FloorplanLayout) {
    return requestJson<{ layout: FloorplanLayout }>(
      `/api/workspaces/${encodeURIComponent(slug)}/layout`,
      {
        method: 'PUT',
        body: JSON.stringify(layout),
      }
    );
  },

  async updateMemberRole(slug: string, userId: string, role: Exclude<UserRole, 'GUEST'>) {
    return requestJson(`/api/workspaces/${encodeURIComponent(slug)}/members/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  async createPostIt(
    slug: string,
    payload: { deskId: string; recipientId: string; message: string; color: PostItNote['color'] }
  ) {
    return requestJson<{ postIt: PostItNote }>(
      `/api/workspaces/${encodeURIComponent(slug)}/postits`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async markPostItRead(slug: string, id: string) {
    return requestJson<{ postIt: PostItNote }>(
      `/api/workspaces/${encodeURIComponent(slug)}/postits/${encodeURIComponent(id)}/read`,
      { method: 'POST' }
    );
  },

  async createGuestInvite(slug: string, roomId: string) {
    return requestJson<{ invite: { token: string; roomId: string; roomName: string } }>(
      `/api/workspaces/${encodeURIComponent(slug)}/invites`,
      {
        method: 'POST',
        body: JSON.stringify({ roomId }),
      }
    );
  },

  async fetchRoomArtifact(slug: string, roomId: string) {
    return requestJson<{ artifact: RoomArtifact }>(
      `/api/workspaces/${encodeURIComponent(slug)}/rooms/${encodeURIComponent(roomId)}`
    );
  },

  async saveRoomArtifact(
    slug: string,
    roomId: string,
    patch: { scratchpad?: string; pinnedLinks?: PinnedLink[] }
  ) {
    return requestJson<{ artifact: RoomArtifact }>(
      `/api/workspaces/${encodeURIComponent(slug)}/rooms/${encodeURIComponent(roomId)}/artifacts`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    );
  },

  async fetchLiveKitToken(workspaceSlug: string, roomId: string) {
    return requestJson<{
      token: string;
      livekitUrl: string;
      roomName: string;
      identity: string;
    }>('/api/media/token', {
      method: 'POST',
      body: JSON.stringify({ workspaceSlug, roomId }),
    });
  },
};
