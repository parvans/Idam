'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DeskState } from '@hearth/shared';

export interface LocalProfileState {
  id: string;
  name: string;
  email: string;
  title: string;
  avatarColor: string;
  deskState: DeskState;
  activityPointer: string;
  trinkets: string[];
  statusQuote: string;
  preferredMicId: string;
  preferredSpeakerId: string;
  isAuthenticated: boolean;
  onboarded: boolean;
  setProfile: (patch: Partial<LocalProfileState>) => void;
  toggleTrinket: (trinketId: string) => void;
  resetDemo: () => void;
}

const DEFAULT_PROFILE = {
  id: 'local-user',
  name: 'Alex Morgan',
  email: 'alex@hearth.studio',
  title: 'Product Engineer',
  avatarColor: '#e0643b',
  deskState: 'OPEN_DOOR' as DeskState,
  activityPointer: 'Exploring Hearth spatial floorplan',
  trinkets: ['lamp', 'duck'],
  statusQuote: 'Building Hearth',
  preferredMicId: 'default',
  preferredSpeakerId: 'default',
  isAuthenticated: false,
  onboarded: false,
};

export const useLocalProfileStore = create<LocalProfileState>()(
  persist(
    (set) => ({
      ...DEFAULT_PROFILE,
      setProfile: (patch) => set((state) => ({ ...state, ...patch })),
      toggleTrinket: (trinketId) =>
        set((state) => {
          const exists = state.trinkets.includes(trinketId);
          if (exists) {
            return { trinkets: state.trinkets.filter((t) => t !== trinketId) };
          }
          if (state.trinkets.length >= 3) {
            return { trinkets: [...state.trinkets.slice(1), trinketId] };
          }
          return { trinkets: [...state.trinkets, trinketId] };
        }),
      resetDemo: () => set(DEFAULT_PROFILE),
    }),
    {
      name: 'hearth-local-profile-v1',
    }
  )
);
