import { createMiddleware } from 'hono/factory';
import { and, eq } from 'drizzle-orm';
import type { UserTier } from '@coachos/shared';
import { getDb, type Database } from '../db/client';
import { coachClients, users } from '../db/schema';
import type { Env } from '../env';
import { errorBody } from '../lib/http';
import { maxClientsForTier } from '../services/authHelpers';

/**
 * Role and tier gates for the coach ecosystem.
 * Source of truth: docs/02_PRD.md §5 and
 * docs/04_STEP_BY_STEP_IMPLEMENTATION_ROADMAP.md Task 2.4.
 *
 * During beta, `BETA_FREE_UNLOCK="true"` bypasses the client cap while
 * leaving the gate code active and testable.
 */

export const requireCoachRole = createMiddleware<Env>(async (c, next) => {
  const user = c.get('user');
  if (user.role !== 'coach') {
    return c.json(
      errorBody('FORBIDDEN', 'Coach access is required for this route.'),
      403,
    );
  }
  await next();
});

export interface CoachCapacity {
  allowed: boolean;
  tier: UserTier;
  maxClients: number | null;
  activeClients: number;
  betaFreeUnlock: boolean;
}

/** Current coach capacity; `maxClients === null` means unlimited. */
export async function checkCoachCapacity(
  db: Database,
  coachId: string,
  betaFreeUnlock: boolean,
): Promise<CoachCapacity> {
  const row = await db
    .select({ tier: users.tier })
    .from(users)
    .where(eq(users.id, coachId))
    .get();
  const tier: UserTier = row?.tier ?? 'coach_free';
  const activeRows = await db
    .select({ id: coachClients.id })
    .from(coachClients)
    .where(
      and(
        eq(coachClients.coachId, coachId),
        eq(coachClients.status, 'active'),
      ),
    )
    .all();
  const maxClients = maxClientsForTier('coach', tier);
  return {
    allowed:
      betaFreeUnlock ||
      maxClients === null ||
      activeRows.length < maxClients,
    tier,
    maxClients,
    activeClients: activeRows.length,
    betaFreeUnlock,
  };
}

/** Reusable middleware for routes that add a new active client. */
export const coachTierGate = createMiddleware<Env>(async (c, next) => {
  const user = c.get('user');
  const capacity = await checkCoachCapacity(
    getDb(c.env.DB),
    user.id,
    c.env.BETA_FREE_UNLOCK === 'true',
  );
  if (!capacity.allowed) {
    return c.json(
      errorBody(
        'TIER_LIMIT_REACHED',
        `Your ${capacity.tier} plan allows ${capacity.maxClients ?? 'unlimited'} active clients.`,
      ),
      403,
    );
  }
  await next();
});
