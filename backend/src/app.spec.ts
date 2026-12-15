import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DEFAULT_OFFICE_LAYOUT } from '@hearth/shared';
import { AppModule } from './app.module';

describe('Hearth API (Phase 4 REST, Auth & RBAC)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    delete process.env.DATABASE_URL;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports health check in memory fallback mode without DATABASE_URL', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.storageMode).toBe('memory');
  });

  it('mints OWNER and MEMBER tokens and enforces layout RBAC', async () => {
    const demoRes = await request(app.getHttpServer())
      .post('/api/auth/demo')
      .expect(201);
    const ownerToken = demoRes.body.token as string;
    expect(ownerToken).toBeTruthy();

    const memberRes = await request(app.getHttpServer())
      .post('/api/auth/magic-link')
      .send({ email: 'new.member@hearth.studio', name: 'New Member' })
      .expect(201);
    const memberToken = memberRes.body.token as string;

    // Member can read workspace
    await request(app.getHttpServer())
      .get('/api/workspaces/hearth-hq')
      .set('Authorization', `Bearer ${memberToken}`)
      .expect(200);

    // Member cannot overwrite office layout (Owner only)
    await request(app.getHttpServer())
      .put('/api/workspaces/hearth-hq/layout')
      .set('Authorization', `Bearer ${memberToken}`)
      .send(DEFAULT_OFFICE_LAYOUT)
      .expect(403);

    // Owner can update office layout
    const updatedLayout = {
      ...DEFAULT_OFFICE_LAYOUT,
      name: 'Hearth Studio HQ v2',
    };
    const putRes = await request(app.getHttpServer())
      .put('/api/workspaces/hearth-hq/layout')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(updatedLayout)
      .expect(200);
    expect(putRes.body.layout.name).toBe('Hearth Studio HQ v2');
  });

  it('creates and reads Desk Post-It notes', async () => {
    const demoRes = await request(app.getHttpServer())
      .post('/api/auth/demo')
      .expect(201);
    const ownerToken = demoRes.body.token as string;

    const createRes = await request(app.getHttpServer())
      .post('/api/workspaces/hearth-hq/postits')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        deskId: 'desk-leo',
        recipientId: 'bot-leo',
        message: 'Check Phase 4 API persistence!',
        color: 'mint',
      })
      .expect(201);

    const noteId = createRes.body.postIt.id as string;
    expect(createRes.body.postIt.readAt).toBeNull();

    const readRes = await request(app.getHttpServer())
      .post(`/api/workspaces/hearth-hq/postits/${noteId}/read`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(201);
    expect(readRes.body.postIt.readAt).toBeTruthy();
  });

  it('strictly isolates Guest invite tokens to their single authorized room', async () => {
    const exchangeRes = await request(app.getHttpServer())
      .post('/api/invites/design-critique-2026/exchange')
      .send({ guestName: 'External Reviewer' })
      .expect(201);

    const guestToken = exchangeRes.body.token as string;
    expect(exchangeRes.body.invite.roomId).toBe('room-design-studio');

    // Allowed inside Design Studio
    const roomRes = await request(app.getHttpServer())
      .get('/api/workspaces/hearth-hq/rooms/room-design-studio')
      .set('Authorization', `Bearer ${guestToken}`)
      .expect(200);
    expect(roomRes.body.artifact.roomId).toBe('room-design-studio');

    // Blocked from workspace floorplan roaming
    await request(app.getHttpServer())
      .get('/api/workspaces/hearth-hq')
      .set('Authorization', `Bearer ${guestToken}`)
      .expect(403);

    // Blocked from other Meeting Rooms
    await request(app.getHttpServer())
      .get('/api/workspaces/hearth-hq/rooms/room-war-room')
      .set('Authorization', `Bearer ${guestToken}`)
      .expect(403);

    // Blocked from workspace Post-Its
    await request(app.getHttpServer())
      .get('/api/workspaces/hearth-hq/postits')
      .set('Authorization', `Bearer ${guestToken}`)
      .expect(403);
  });
});
