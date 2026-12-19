import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_OFFICE_LAYOUT, INITIAL_SIMULATED_MEMBERS } from '@idam/shared';
import { LiveKitSpatialBridge } from '@/audio/LiveKitSpatialBridge';
import type { SpatialAudioClient } from '@/audio/SpatialAudioClient';

describe('Phase 6 LiveKitSpatialBridge spatial culling & data channel', () => {
  it('toggles SFU track subscription based on proximity and walled room isolation', () => {
    const updatePeerSpatial = vi.fn();
    const spatialAudio = {
      updatePeerSpatial,
    } as unknown as SpatialAudioClient;

    const bridge = new LiveKitSpatialBridge(spatialAudio);
    const setSubscribedA = vi.fn();
    const setSubscribedB = vi.fn();

    // Inject mock connected LiveKit Room state
    const internal = bridge as unknown as {
      connected: boolean;
      room: {
        remoteParticipants: Map<
          string,
          {
            identity: string;
            audioTrackPublications: Map<string, { setSubscribed: (v: boolean) => void }>;
          }
        >;
      };
    };

    internal.connected = true;
    internal.room = {
      remoteParticipants: new Map([
        [
          'bot-leo',
          {
            identity: 'bot-leo',
            audioTrackPublications: new Map([['pub-leo', { setSubscribed: setSubscribedA }]]),
          },
        ],
        [
          'bot-sam',
          {
            identity: 'bot-sam',
            audioTrackPublications: new Map([['pub-sam', { setSubscribed: setSubscribedB }]]),
          },
        ],
      ]),
    };

    const me = {
      ...INITIAL_SIMULATED_MEMBERS[1],
      id: 'local-user',
      x: 1100,
      y: 540,
      currentRoomId: null,
    };

    // Leo is right next to us on open floor -> subscribed (gain ~1); Sam is inside Design Studio -> unsubscribed!
    bridge.syncSpatialAudio(me, INITIAL_SIMULATED_MEMBERS, DEFAULT_OFFICE_LAYOUT);

    expect(setSubscribedA).toHaveBeenCalledWith(true);
    expect(setSubscribedB).toHaveBeenCalledWith(false);
    expect(updatePeerSpatial).toHaveBeenCalledWith('bot-leo', 1, expect.any(Number));
    expect(updatePeerSpatial).toHaveBeenCalledWith('bot-sam', 0, 0);
  });
});
