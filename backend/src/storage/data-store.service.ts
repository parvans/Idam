import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  DEFAULT_OFFICE_LAYOUT,
  INITIAL_POST_ITS,
  INITIAL_ROOM_ARTIFACTS,
  INITIAL_SIMULATED_MEMBERS,
  type FloorplanLayout,
  type PinnedLink,
  type PostItNote,
  type RoomArtifact,
  type UserRole,
} from '@idam/shared';
import {
  and,
  createDbClient,
  desc,
  deskPostIts,
  eq,
  floorplanLayouts,
  guestInvites,
  roomArtifacts,
  roomRecaps,
  users,
  workspaceMembers,
  workspaces,
  type IdamDb,
  type IdamPool,
} from '@idam/db';

export interface WorkspaceMemberRecord {
  userId: string;
  name: string;
  email: string;
  title: string;
  avatarColor: string;
  role: Exclude<UserRole, 'GUEST'>;
}

export interface GuestInviteRecord {
  token: string;
  workspaceSlug: string;
  workspaceName: string;
  roomId: string;
  roomName: string;
  expiresAt: string;
}

@Injectable()
export class DataStoreService implements OnModuleInit, OnModuleDestroy {
  private db: IdamDb | null = null;
  private pool: IdamPool | null = null;
  private storageMode: 'postgres' | 'memory' = 'memory';

  // In-memory repository seeded from shared presets (used when DATABASE_URL is absent or in unit tests)
  private memLayouts = new Map<string, FloorplanLayout>([
    ['idam-hq', structuredClone(DEFAULT_OFFICE_LAYOUT)],
  ]);
  private memMembers = new Map<string, WorkspaceMemberRecord[]>([
    [
      'idam-hq',
      [
        {
          userId: 'local-user',
          name: 'Alex Morgan',
          email: 'alex@idam.studio',
          title: 'Product Engineer',
          avatarColor: '#e0643b',
          role: 'OWNER',
        },
        ...INITIAL_SIMULATED_MEMBERS.map((m) => ({
          userId: m.id,
          name: m.name,
          email: `${m.id}@idam.studio`,
          title: m.title,
          avatarColor: m.avatarColor,
          role: (m.role === 'GUEST' ? 'MEMBER' : m.role) as Exclude<UserRole, 'GUEST'>,
        })),
      ],
    ],
  ]);
  private memPostIts = new Map<string, PostItNote[]>([
    ['idam-hq', structuredClone(INITIAL_POST_ITS)],
  ]);
  private memArtifacts = new Map<string, Record<string, RoomArtifact>>([
    ['idam-hq', structuredClone(INITIAL_ROOM_ARTIFACTS)],
  ]);
  private memYjsSnapshots = new Map<string, string>();
  private memInvites = new Map<string, GuestInviteRecord>([
    [
      'design-critique-2026',
      {
        token: 'design-critique-2026',
        workspaceSlug: 'idam-hq',
        workspaceName: 'Idam Studio HQ',
        roomId: 'room-design-studio',
        roomName: 'Design Studio',
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
      },
    ],
  ]);

  async onModuleInit() {
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) return;
    try {
      const { db, pool } = createDbClient(dbUrl);
      await pool.query('SELECT 1');
      this.db = db;
      this.pool = pool;
      this.storageMode = 'postgres';
    } catch {
      this.storageMode = 'memory';
    }
  }

  async onModuleDestroy() {
    if (this.pool) {
      await this.pool.end();
    }
  }

  public getStorageMode(): 'postgres' | 'memory' {
    return this.storageMode;
  }

  public async upsertUser(email: string, name?: string): Promise<WorkspaceMemberRecord> {
    const normalizedEmail = email.trim().toLowerCase();
    const displayName = name?.trim() || normalizedEmail.split('@')[0] || 'Idam Member';
    const members = this.memMembers.get('idam-hq') ?? [];
    const existing = members.find((m) => m.email.toLowerCase() === normalizedEmail);
    if (existing) return existing;

    const created: WorkspaceMemberRecord = {
      userId: `user-${Date.now()}`,
      name: displayName,
      email: normalizedEmail,
      title: 'Workspace Member',
      avatarColor: '#e0643b',
      role: 'MEMBER',
    };

    if (this.db) {
      try {
        await this.db
          .insert(users)
          .values({
            id: created.userId,
            email: created.email,
            name: created.name,
            title: created.title,
            avatarColor: created.avatarColor,
          })
          .onConflictDoNothing();
        const [ws] = await this.db
          .select()
          .from(workspaces)
          .where(eq(workspaces.slug, 'idam-hq'))
          .limit(1);
        if (ws) {
          await this.db
            .insert(workspaceMembers)
            .values({
              id: `wm-${created.userId}`,
              workspaceId: ws.id,
              userId: created.userId,
              role: created.role,
            })
            .onConflictDoNothing();
        }
      } catch {
        // Fallback to memory on transient DB errors
      }
    }

    this.memMembers.set('idam-hq', [...members, created]);
    return created;
  }

  public async getWorkspaceSnapshot(slug: string) {
    if (this.db) {
      const [ws] = await this.db
        .select()
        .from(workspaces)
        .where(eq(workspaces.slug, slug))
        .limit(1);
      if (ws) {
        const [layoutRow] = await this.db
          .select()
          .from(floorplanLayouts)
          .where(eq(floorplanLayouts.workspaceId, ws.id))
          .limit(1);
        const memberRows = await this.db
          .select({
            userId: users.id,
            name: users.name,
            email: users.email,
            title: users.title,
            avatarColor: users.avatarColor,
            role: workspaceMembers.role,
          })
          .from(workspaceMembers)
          .innerJoin(users, eq(workspaceMembers.userId, users.id))
          .where(eq(workspaceMembers.workspaceId, ws.id));
        const postItRows = await this.db
          .select()
          .from(deskPostIts)
          .where(eq(deskPostIts.workspaceId, ws.id))
          .orderBy(desc(deskPostIts.createdAt));

        return {
          slug: ws.slug,
          name: ws.name,
          layout: layoutRow?.layoutJson ?? structuredClone(DEFAULT_OFFICE_LAYOUT),
          members: memberRows,
          postIts: postItRows.map((p) => ({
            id: p.id,
            deskId: p.deskId,
            recipientId: p.recipientId,
            authorId: p.authorId,
            authorName: p.authorName,
            message: p.message,
            color: p.color,
            createdAt: p.createdAt.toISOString(),
            readAt: p.readAt ? p.readAt.toISOString() : null,
          })),
        };
      }
    }

    const layout =
      this.memLayouts.get(slug) ?? structuredClone(DEFAULT_OFFICE_LAYOUT);
    return {
      slug,
      name: layout.name,
      layout,
      members: this.memMembers.get(slug) ?? this.memMembers.get('idam-hq')!,
      postIts: this.memPostIts.get(slug) ?? [],
    };
  }

  public async updateLayout(slug: string, layout: FloorplanLayout): Promise<FloorplanLayout> {
    if (this.db) {
      const [ws] = await this.db
        .select()
        .from(workspaces)
        .where(eq(workspaces.slug, slug))
        .limit(1);
      if (ws) {
        await this.db
          .update(floorplanLayouts)
          .set({ layoutJson: layout, updatedAt: new Date() })
          .where(eq(floorplanLayouts.workspaceId, ws.id));
      }
    }
    this.memLayouts.set(slug, layout);
    return layout;
  }

  public async updateMemberRole(
    slug: string,
    userId: string,
    role: Exclude<UserRole, 'GUEST'>
  ): Promise<WorkspaceMemberRecord | null> {
    if (this.db) {
      const [ws] = await this.db
        .select()
        .from(workspaces)
        .where(eq(workspaces.slug, slug))
        .limit(1);
      if (ws) {
        await this.db
          .update(workspaceMembers)
          .set({ role })
          .where(
            and(
              eq(workspaceMembers.workspaceId, ws.id),
              eq(workspaceMembers.userId, userId)
            )
          );
      }
    }

    const members = this.memMembers.get(slug) ?? this.memMembers.get('idam-hq') ?? [];
    let updated: WorkspaceMemberRecord | null = null;
    const next = members.map((m) => {
      if (m.userId === userId) {
        updated = { ...m, role };
        return updated;
      }
      return m;
    });
    this.memMembers.set(slug, next);
    return updated;
  }

  public async getRoomArtifact(slug: string, roomId: string): Promise<RoomArtifact> {
    if (this.db) {
      const [ws] = await this.db
        .select()
        .from(workspaces)
        .where(eq(workspaces.slug, slug))
        .limit(1);
      if (ws) {
        const [art] = await this.db
          .select()
          .from(roomArtifacts)
          .where(and(eq(roomArtifacts.workspaceId, ws.id), eq(roomArtifacts.roomId, roomId)))
          .limit(1);
        const recaps = await this.db
          .select()
          .from(roomRecaps)
          .where(and(eq(roomRecaps.workspaceId, ws.id), eq(roomRecaps.roomId, roomId)))
          .orderBy(desc(roomRecaps.createdAt));
        if (art) {
          return {
            roomId: art.roomId,
            roomName: art.roomName,
            scratchpad: art.scratchpad,
            pinnedLinks: art.pinnedLinks,
            recaps: recaps.map((r) => ({
              id: r.id,
              roomId: r.roomId,
              createdAt: r.createdAt.toISOString(),
              participants: r.participants,
              bullets: r.bullets,
              actionItems: r.actionItems,
            })),
          };
        }
      }
    }

    const byRoom = this.memArtifacts.get(slug) ?? {};
    return (
      byRoom[roomId] ?? {
        roomId,
        roomName: roomId === 'room-war-room' ? 'Incident & War Room' : 'Design Studio',
        scratchpad: '',
        pinnedLinks: [],
        recaps: [],
      }
    );
  }

  public async updateRoomArtifact(
    slug: string,
    roomId: string,
    patch: { scratchpad?: string; pinnedLinks?: PinnedLink[] }
  ): Promise<RoomArtifact> {
    const current = await this.getRoomArtifact(slug, roomId);
    const updated: RoomArtifact = {
      ...current,
      ...(patch.scratchpad !== undefined ? { scratchpad: patch.scratchpad } : {}),
      ...(patch.pinnedLinks !== undefined ? { pinnedLinks: patch.pinnedLinks } : {}),
    };

    if (this.db) {
      const [ws] = await this.db
        .select()
        .from(workspaces)
        .where(eq(workspaces.slug, slug))
        .limit(1);
      if (ws) {
        await this.db
          .insert(roomArtifacts)
          .values({
            id: `art-${slug}-${roomId}`,
            workspaceId: ws.id,
            roomId,
            roomName: updated.roomName,
            scratchpad: updated.scratchpad,
            pinnedLinks: updated.pinnedLinks,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [roomArtifacts.workspaceId, roomArtifacts.roomId],
            set: {
              scratchpad: updated.scratchpad,
              pinnedLinks: updated.pinnedLinks,
              updatedAt: new Date(),
            },
          });
      }
    }

    const byRoom = this.memArtifacts.get(slug) ?? {};
    this.memArtifacts.set(slug, { ...byRoom, [roomId]: updated });
    return updated;
  }

  public async getRoomYjsSnapshot(slug: string, roomId: string): Promise<string | null> {
    if (this.db) {
      const [ws] = await this.db
        .select()
        .from(workspaces)
        .where(eq(workspaces.slug, slug))
        .limit(1);
      if (ws) {
        const [art] = await this.db
          .select({ yjsSnapshotBase64: roomArtifacts.yjsSnapshotBase64 })
          .from(roomArtifacts)
          .where(and(eq(roomArtifacts.workspaceId, ws.id), eq(roomArtifacts.roomId, roomId)))
          .limit(1);
        if (art?.yjsSnapshotBase64) return art.yjsSnapshotBase64;
      }
    }
    return this.memYjsSnapshots.get(`${slug}:${roomId}`) ?? null;
  }

  public async saveRoomYjsSnapshot(
    slug: string,
    roomId: string,
    snapshotBase64: string,
    scratchpad?: string
  ): Promise<void> {
    this.memYjsSnapshots.set(`${slug}:${roomId}`, snapshotBase64);
    const current = await this.getRoomArtifact(slug, roomId);
    const nextScratch = scratchpad !== undefined ? scratchpad : current.scratchpad;

    if (this.db) {
      const [ws] = await this.db
        .select()
        .from(workspaces)
        .where(eq(workspaces.slug, slug))
        .limit(1);
      if (ws) {
        await this.db
          .insert(roomArtifacts)
          .values({
            id: `art-${slug}-${roomId}`,
            workspaceId: ws.id,
            roomId,
            roomName: current.roomName,
            scratchpad: nextScratch,
            pinnedLinks: current.pinnedLinks,
            yjsSnapshotBase64: snapshotBase64,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [roomArtifacts.workspaceId, roomArtifacts.roomId],
            set: {
              scratchpad: nextScratch,
              yjsSnapshotBase64: snapshotBase64,
              updatedAt: new Date(),
            },
          });
      }
    }

    const byRoom = this.memArtifacts.get(slug) ?? {};
    this.memArtifacts.set(slug, {
      ...byRoom,
      [roomId]: { ...current, scratchpad: nextScratch },
    });
  }

  public async listPostIts(slug: string): Promise<PostItNote[]> {
    const snap = await this.getWorkspaceSnapshot(slug);
    return snap.postIts;
  }

  public async createPostIt(
    slug: string,
    input: Omit<PostItNote, 'id' | 'createdAt' | 'readAt'>
  ): Promise<PostItNote> {
    const note: PostItNote = {
      ...input,
      id: `postit-${Date.now()}`,
      createdAt: new Date().toISOString(),
      readAt: null,
    };

    if (this.db) {
      const [ws] = await this.db
        .select()
        .from(workspaces)
        .where(eq(workspaces.slug, slug))
        .limit(1);
      if (ws) {
        await this.db.insert(deskPostIts).values({
          id: note.id,
          workspaceId: ws.id,
          deskId: note.deskId,
          recipientId: note.recipientId,
          authorId: note.authorId,
          authorName: note.authorName,
          message: note.message,
          color: note.color,
        });
      }
    }

    const existing = this.memPostIts.get(slug) ?? [];
    this.memPostIts.set(slug, [note, ...existing]);
    return note;
  }

  public async markPostItRead(slug: string, id: string): Promise<PostItNote | null> {
    const readAt = new Date().toISOString();
    if (this.db) {
      await this.db
        .update(deskPostIts)
        .set({ readAt: new Date(readAt) })
        .where(eq(deskPostIts.id, id));
    }
    const existing = this.memPostIts.get(slug) ?? [];
    let matched: PostItNote | null = null;
    this.memPostIts.set(
      slug,
      existing.map((n) => {
        if (n.id === id) {
          matched = { ...n, readAt };
          return matched;
        }
        return n;
      })
    );
    return matched;
  }

  public async createGuestInvite(
    slug: string,
    roomId: string,
    createdById: string
  ): Promise<GuestInviteRecord> {
    const snap = await this.getWorkspaceSnapshot(slug);
    const zone = snap.layout.zones.find((z) => z.id === roomId);
    const roomName = zone?.name ?? 'Design Studio';
    const token = `guest-${roomId.replace('room-', '')}-${Date.now().toString(36)}`;
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);

    const record: GuestInviteRecord = {
      token,
      workspaceSlug: slug,
      workspaceName: snap.name,
      roomId,
      roomName,
      expiresAt: expiresAt.toISOString(),
    };

    if (this.db) {
      const [ws] = await this.db
        .select()
        .from(workspaces)
        .where(eq(workspaces.slug, slug))
        .limit(1);
      if (ws) {
        await this.db.insert(guestInvites).values({
          id: `inv-${Date.now()}`,
          token,
          workspaceId: ws.id,
          roomId,
          roomName,
          createdById,
          expiresAt,
        });
      }
    }

    this.memInvites.set(token, record);
    return record;
  }

  public async getGuestInvite(token: string): Promise<GuestInviteRecord | null> {
    if (this.db) {
      const [inv] = await this.db
        .select()
        .from(guestInvites)
        .where(eq(guestInvites.token, token))
        .limit(1);
      if (inv) {
        const [ws] = await this.db
          .select()
          .from(workspaces)
          .where(eq(workspaces.id, inv.workspaceId))
          .limit(1);
        return {
          token: inv.token,
          workspaceSlug: ws?.slug ?? 'idam-hq',
          workspaceName: ws?.name ?? 'Idam Studio HQ',
          roomId: inv.roomId,
          roomName: inv.roomName,
          expiresAt: inv.expiresAt.toISOString(),
        };
      }
    }

    return this.memInvites.get(token) ?? null;
  }
}
