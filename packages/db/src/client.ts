import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export function createDbClient(connectionString: string) {
  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });
  return { db, pool };
}

export type HearthDbClient = ReturnType<typeof createDbClient>;
export type HearthDb = HearthDbClient['db'];
export type HearthPool = HearthDbClient['pool'];
