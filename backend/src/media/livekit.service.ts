import { ForbiddenException, Injectable } from '@nestjs/common';
import { AccessToken } from 'livekit-server-sdk';
import type { UserRole } from '@idam/shared';

export interface MintMediaTokenInput {
  userId: string;
  name: string;
  role: UserRole;
  workspaceSlug: string;
  roomId: string; // 'floor' or a specific meeting roomId
  allowedRoomId?: string;
}

@Injectable()
export class LiveKitService {
  private readonly apiKey = process.env.LIVEKIT_API_KEY ?? 'devkey';
  private readonly apiSecret = process.env.LIVEKIT_API_SECRET ?? 'secret';
  private readonly publicUrl =
    process.env.NEXT_PUBLIC_LIVEKIT_URL ??
    process.env.LIVEKIT_URL ??
    'ws://localhost:7880';

  public async mintParticipantToken(input: MintMediaTokenInput): Promise<{
    token: string;
    livekitUrl: string;
    roomName: string;
    identity: string;
  }> {
    if (input.role === 'GUEST') {
      if (!input.allowedRoomId || input.roomId !== input.allowedRoomId) {
        throw new ForbiddenException(
          'Guest LiveKit media token is restricted strictly to the invited room'
        );
      }
    }

    const roomName =
      input.roomId === 'floor'
        ? `idam:${input.workspaceSlug}:floor`
        : `idam:${input.workspaceSlug}:room:${input.roomId}`;

    const at = new AccessToken(this.apiKey, this.apiSecret, {
      identity: input.userId,
      name: input.name,
      ttl: '4h',
      metadata: JSON.stringify({
        role: input.role,
        workspaceSlug: input.workspaceSlug,
        roomId: input.roomId,
      }),
    });

    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    const token = await at.toJwt();
    return {
      token,
      livekitUrl: this.publicUrl,
      roomName,
      identity: input.userId,
    };
  }
}
