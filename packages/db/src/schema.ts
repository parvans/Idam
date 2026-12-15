import {
  boolean,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type {
  DeskState,
  FloorplanLayout,
  PinnedLink,
  UserRole,
} from '@hearth/shared';

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  title: text('title').notNull().default('Workspace Member'),
  avatarColor: text('avatar_color').notNull().default('#e0643b'),
  preferredDeskState: text('preferred_desk_state')
    .$type<DeskState>()
    .notNull()
    .default('OPEN_DOOR'),
  trinkets: jsonb('trinkets').$type<string[]>().notNull().default([]),
  statusQuote: text('status_quote'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workspaces = pgTable('workspaces', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').$type<Exclude<UserRole, 'GUEST'>>().notNull().default('MEMBER'),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('workspace_member_unique').on(table.workspaceId, table.userId)]
);

export const floorplanLayouts = pgTable('floorplan_layouts', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .unique()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  layoutJson: jsonb('layout_json').$type<FloorplanLayout>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const deskPostIts = pgTable('desk_post_its', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  deskId: text('desk_id').notNull(),
  recipientId: text('recipient_id').notNull(),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  message: text('message').notNull(),
  color: text('color').$type<'amber' | 'mint' | 'sky' | 'rose'>().notNull().default('amber'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  readAt: timestamp('read_at'),
});

export const roomArtifacts = pgTable(
  'room_artifacts',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    roomId: text('room_id').notNull(),
    roomName: text('room_name').notNull(),
    scratchpad: text('scratchpad').notNull().default(''),
    pinnedLinks: jsonb('pinned_links').$type<PinnedLink[]>().notNull().default([]),
    yjsSnapshotBase64: text('yjs_snapshot_base64'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('workspace_room_unique').on(table.workspaceId, table.roomId)]
);

export const roomRecaps = pgTable('room_recaps', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  roomId: text('room_id').notNull(),
  participants: jsonb('participants').$type<string[]>().notNull().default([]),
  bullets: jsonb('bullets').$type<string[]>().notNull().default([]),
  actionItems: jsonb('action_items').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const guestInvites = pgTable('guest_invites', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  roomId: text('room_id').notNull(),
  roomName: text('room_name').notNull(),
  createdById: text('created_by_id').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const calendarConnections = pgTable(
  'calendar_connections',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').$type<'GOOGLE' | 'OUTLOOK'>().notNull(),
    connected: boolean('connected').notNull().default(false),
    dndActive: boolean('dnd_active').notNull().default(false),
    eventTitle: text('event_title'),
    untilIso: text('until_iso'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('user_provider_unique').on(table.userId, table.provider)]
);
