import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { TokenVerifier } from 'livekit-server-sdk';
import { AppModule } from './app.module';
import { signIdamToken } from './common/jwt';

describe('Idam LiveKit Media SFU Tokens (Phase 6)', () => {
  let app: INestApplication;
  let memberToken: string;
  let guestToken: string;

  beforeAll(async () => {
    delete process.env.DATABASE_URL;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    memberToken = signIdamToken({
      sub: 'user-member',
      name: 'Maya Chen',
      role: 'MEMBER',
      workspaceSlug: 'idam-hq',
    });

    guestToken = signIdamToken({
      sub: 'guest-99',
      name: 'External Guest',
      role: 'GUEST',
      workspaceSlug: 'idam-hq',
      allowedRoomId: 'room-design-studio',
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects unauthenticated media token requests', async () => {
    await request(app.getHttpServer())
      .post('/api/media/token')
      .send({ workspaceSlug: 'idam-hq', roomId: 'floor' })
      .expect(401);
  });

  it('mints verifiable LiveKit JWT grants for members on floor and rooms', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/media/token')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ workspaceSlug: 'idam-hq', roomId: 'floor' })
      .expect(201);

    expect(res.body.roomName).toBe('idam:idam-hq:floor');
    expect(res.body.identity).toBe('user-member');

    const verifier = new TokenVerifier('devkey', 'secret');
    const claims = await verifier.verify(res.body.token as string);
    expect(claims.sub).toBe('user-member');
    expect(claims.video?.room).toBe('idam:idam-hq:floor');
    expect(claims.video?.roomJoin).toBe(true);
    expect(claims.video?.canPublish).toBe(true);
    expect(claims.video?.canSubscribe).toBe(true);
  });

  it('strictly scopes Guest LiveKit tokens to their authorized room only', async () => {
    const okRes = await request(app.getHttpServer())
      .post('/api/media/token')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ workspaceSlug: 'idam-hq', roomId: 'room-design-studio' })
      .expect(201);

    expect(okRes.body.roomName).toBe('idam:idam-hq:room:room-design-studio');

    // Guest blocked from floor audio
    await request(app.getHttpServer())
      .post('/api/media/token')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ workspaceSlug: 'idam-hq', roomId: 'floor' })
      .expect(403);

    // Guest blocked from another meeting room
    await request(app.getHttpServer())
      .post('/api/media/token')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ workspaceSlug: 'idam-hq', roomId: 'room-war-room' })
      .expect(403);
  });
});
