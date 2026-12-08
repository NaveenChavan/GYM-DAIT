import { defineConfig } from 'drizzle-kit';

/**
 * Drizzle Kit config for Cloudflare D1.
 * `drizzle-kit generate` writes plain SQL migrations to ./drizzle,
 * which Wrangler applies via `wrangler d1 migrations apply coachos_db --local`.
 */
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './drizzle',
  verbose: true,
  strict: true,
});
