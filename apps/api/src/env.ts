import type { D1Database } from '@cloudflare/workers-types';
import type { UserRole, UserTier } from '@coachos/shared';

/** Cloudflare Worker bindings and environment variables. */
export type Bindings = {
  DB: D1Database;
  JWT_SECRET: string;
  AI_API_KEY: string;
  APP_ENV: string;
  BETA_FREE_UNLOCK: string;
  CORS_ORIGIN: string;
  AI_BASE_URL: string;
  AI_MODEL: string;
};

/** Claims carried inside the 7-day JWT and attached by `requireAuth`. */
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  tier: UserTier;
}

export type Env = {
  Bindings: Bindings;
  Variables: {
    user: AuthUser;
    /** Set by the coach ownership middleware for `/clients/:clientId` routes. */
    clientId: string;
  };
};
