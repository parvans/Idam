import {
  DEFAULT_OFFICE_LAYOUT,
  INITIAL_POST_ITS,
  INITIAL_ROOM_ARTIFACTS,
} from '@idam/shared';
import { createDbClient } from './client';
import {
  deskPostIts,
  floorplanLayouts,
  guestInvites,
  roomArtifacts,
  roomRecaps,
  users,
  workspaceMembers,
  workspaces,
} from './schema';

export async function seedDatabase(connectionString: string) {
  const { db, pool } = createDbClient(connectionString);
  try {
    await db
      .insert(users)
      .values([
        {
          id: 'local-user',
          email: 'alex@idam.studio',
          name: 'Alex Morgan',
          title: 'Product Engineer',
          avatarColor: '#e0643b',
          preferredDeskState: 'OPEN_DOOR',
          trinkets: ['lamp', 'duck'],
          statusQuote: 'Building Idam',
        },
        {
          id: 'bot-leo',
          email: 'leo@idam.studio',
          name: 'Leo Rivera',
          title: 'Product Design Lead',
          avatarColor: '#d97706',
          preferredDeskState: 'PAIRING',
          trinkets: ['figma-cube', 'matcha'],
          statusQuote: 'Hop on the Oak Mat!',
        },
      ])
      .onConflictDoNothing();

    await db
      .insert(workspaces)
      .values({
        id: 'ws-idam-hq',
        slug: 'idam-hq',
        name: 'Idam Studio HQ',
        ownerId: 'local-user',
      })
      .onConflictDoNothing();

    await db
      .insert(workspaceMembers)
      .values([
        {
          id: 'wm-local',
          workspaceId: 'ws-idam-hq',
          userId: 'local-user',
          role: 'OWNER',
        },
        {
          id: 'wm-leo',
          workspaceId: 'ws-idam-hq',
          userId: 'bot-leo',
          role: 'OWNER',
        },
      ])
      .onConflictDoNothing();

    await db
      .insert(floorplanLayouts)
      .values({
        id: DEFAULT_OFFICE_LAYOUT.id,
        workspaceId: 'ws-idam-hq',
        layoutJson: DEFAULT_OFFICE_LAYOUT,
      })
      .onConflictDoNothing();

    for (const note of INITIAL_POST_ITS) {
      await db
        .insert(deskPostIts)
        .values({
          id: note.id,
          workspaceId: 'ws-idam-hq',
          deskId: note.deskId,
          recipientId: note.recipientId,
          authorId: note.authorId,
          authorName: note.authorName,
          message: note.message,
          color: note.color,
        })
        .onConflictDoNothing();
    }

    for (const artifact of Object.values(INITIAL_ROOM_ARTIFACTS)) {
      await db
        .insert(roomArtifacts)
        .values({
          id: `art-${artifact.roomId}`,
          workspaceId: 'ws-idam-hq',
          roomId: artifact.roomId,
          roomName: artifact.roomName,
          scratchpad: artifact.scratchpad,
          pinnedLinks: artifact.pinnedLinks,
        })
        .onConflictDoNothing();

      for (const recap of artifact.recaps) {
        await db
          .insert(roomRecaps)
          .values({
            id: recap.id,
            workspaceId: 'ws-idam-hq',
            roomId: recap.roomId,
            participants: recap.participants,
            bullets: recap.bullets,
            actionItems: recap.actionItems,
          })
          .onConflictDoNothing();
      }
    }

    await db
      .insert(guestInvites)
      .values({
        id: 'invite-demo-1',
        token: 'design-critique-2026',
        workspaceId: 'ws-idam-hq',
        roomId: 'room-design-studio',
        roomName: 'Design Studio',
        createdById: 'local-user',
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
      })
      .onConflictDoNothing();
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url =
    process.env.DATABASE_URL ??
    'postgresql://idam:idam_dev_password@localhost:5432/idam';
  seedDatabase(url)
    .then(() => console.log('Idam database seeded successfully.'))
    .catch((err) => {
      console.error('Failed to seed database:', err);
      process.exit(1);
    });
}
