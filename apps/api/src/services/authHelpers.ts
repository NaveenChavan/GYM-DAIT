import { and, eq } from 'drizzle-orm';
import type { UserRole, UserTier } from '@coachos/shared';
import type { Database } from '../db/client';
import { clientProfiles, coachClients, users } from '../db/schema';

export type UserRow = typeof users.$inferSelect;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phoneWhatsapp: string | null;
  role: UserRole;
  coachCode: string | null;
  tier: UserTier;
  createdAt: string;
}

export function publicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phoneWhatsapp: row.phoneWhatsapp,
    role: row.role,
    coachCode: row.coachCode,
    tier: row.tier,
    createdAt: row.createdAt,
  };
}

/** Maximum active clients for a coach; `null` means unlimited. */
export function maxClientsForTier(
  role: UserRole,
  tier: UserTier,
): number | null {
  if (role !== 'coach') {
    return null;
  }
  if (tier === 'coach_free') {
    return 5;
  }
  if (tier === 'coach_pro') {
    return 30;
  }
  return null;
}

const COACH_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCoachCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  const suffix = Array.from(
    bytes,
    (byte) => COACH_CODE_ALPHABET[byte % COACH_CODE_ALPHABET.length] ?? 'A',
  ).join('');
  return `COACH-${suffix}`;
}

export async function generateUniqueCoachCode(
  db: Database,
): Promise<string> {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const code = randomCoachCode();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.coachCode, code))
      .get();
    if (!existing) {
      return code;
    }
  }
  throw new Error('Could not generate a unique coach code');
}

export interface ActiveCoachSummary {
  id: string;
  name: string;
  email: string;
  coachCode: string | null;
  phoneWhatsapp: string | null;
}

export interface MePayload {
  user: PublicUser;
  activeCoach: ActiveCoachSummary | null;
  hasProfile: boolean;
  activeClientCount: number | null;
  tierLimits: {
    maxClients: number | null;
    betaFreeUnlock: boolean;
  };
}

/** Assemble the `/api/auth/me` payload from the current user's row. */
export async function buildMePayload(
  db: Database,
  row: UserRow,
  betaFreeUnlock: boolean,
): Promise<MePayload> {
  const activeLink = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      coachCode: users.coachCode,
      phoneWhatsapp: users.phoneWhatsapp,
    })
    .from(coachClients)
    .innerJoin(users, eq(users.id, coachClients.coachId))
    .where(
      and(
        eq(coachClients.clientId, row.id),
        eq(coachClients.status, 'active'),
      ),
    )
    .get();

  const profile = await db
    .select({ userId: clientProfiles.userId })
    .from(clientProfiles)
    .where(eq(clientProfiles.userId, row.id))
    .get();

  let activeClientCount: number | null = null;
  if (row.role === 'coach') {
    const activeClients = await db
      .select({ id: coachClients.id })
      .from(coachClients)
      .where(
        and(
          eq(coachClients.coachId, row.id),
          eq(coachClients.status, 'active'),
        ),
      )
      .all();
    activeClientCount = activeClients.length;
  }

  return {
    user: publicUser(row),
    activeCoach: activeLink ?? null,
    hasProfile: Boolean(profile),
    activeClientCount,
    tierLimits: {
      maxClients: maxClientsForTier(row.role, row.tier),
      betaFreeUnlock,
    },
  };
}
