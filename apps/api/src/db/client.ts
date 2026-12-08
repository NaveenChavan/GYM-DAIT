import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import * as schema from './schema';

export type Database = DrizzleD1Database<typeof schema>;

/**
 * Create a typed Drizzle client bound to the Cloudflare D1 `DB` binding.
 * A fresh client is cheap; create it per request from `c.env.DB`.
 */
export function getDb(d1: D1Database): Database {
  return drizzle(d1, { schema });
}

export { schema };
