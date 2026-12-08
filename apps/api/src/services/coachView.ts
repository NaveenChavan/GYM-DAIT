import { and, asc, eq } from 'drizzle-orm';
import type { Goal, ExperienceLevel, UserTier } from '@coachos/shared';
import type { Database } from '../db/client';
import {
  clientProfiles,
  coachClients,
  dietPlans,
  users,
  workoutPlans,
} from '../db/schema';
import { maxClientsForTier } from './authHelpers';
import { computeCompliance, type ComplianceResult } from './compliance';
import { buildHistory } from './history';
import {
  parseDietPlan,
  parseWorkoutPlan,
} from './planProgression';
import { serializeProfile, type ClientProfileView } from './profileView';

/**
 * Read models for the coach dashboard and client inspector.
 * Health flags are only ever returned to the single active coach.
 */

export interface CoachClientSummary {
  linkId: string;
  linkedAt: string;
  client: {
    id: string;
    name: string;
    email: string;
    phoneWhatsapp: string | null;
  };
  profile: {
    goal: Goal;
    experienceLevel: ExperienceLevel;
    daysPerWeek: number;
    sessionMinutes: number;
    mealsPerDay: number;
    healthConditions: readonly string[];
    injuryFlags: readonly string[];
  } | null;
  compliance: ComplianceResult;
  whatsappUrl: string | null;
}

export interface PendingRequestSummary {
  id: string;
  requestedAt: string;
  hasProfile: boolean;
  client: {
    id: string;
    name: string;
    email: string;
    phoneWhatsapp: string | null;
  };
}

export function whatsappUrl(phone: string | null): string | null {
  if (!phone) {
    return null;
  }
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `https://wa.me/91${digits}`;
  }
  if (digits.length >= 11) {
    return `https://wa.me/${digits}`;
  }
  return null;
}

export async function getActiveCoachLink(
  db: Database,
  coachId: string,
  clientId: string,
) {
  return (
    (await db
      .select()
      .from(coachClients)
      .where(
        and(
          eq(coachClients.coachId, coachId),
          eq(coachClients.clientId, clientId),
          eq(coachClients.status, 'active'),
        ),
      )
      .get()) ?? null
  );
}

export async function buildCoachDashboard(
  db: Database,
  coach: { id: string; tier: UserTier; betaFreeUnlock: boolean },
) {
  const [pendingRows, activeRows] = await Promise.all([
    db
      .select({
        id: coachClients.id,
        requestedAt: coachClients.requestedAt,
        clientId: users.id,
        name: users.name,
        email: users.email,
        phoneWhatsapp: users.phoneWhatsapp,
      })
      .from(coachClients)
      .innerJoin(users, eq(users.id, coachClients.clientId))
      .where(
        and(
          eq(coachClients.coachId, coach.id),
          eq(coachClients.status, 'pending'),
        ),
      )
      .orderBy(asc(coachClients.requestedAt))
      .all(),
    db
      .select({
        id: coachClients.id,
        linkedAt: coachClients.updatedAt,
        clientId: users.id,
        name: users.name,
        email: users.email,
        phoneWhatsapp: users.phoneWhatsapp,
      })
      .from(coachClients)
      .innerJoin(users, eq(users.id, coachClients.clientId))
      .where(
        and(
          eq(coachClients.coachId, coach.id),
          eq(coachClients.status, 'active'),
        ),
      )
      .orderBy(asc(users.name))
      .all(),
  ]);

  const pendingRequests: PendingRequestSummary[] = [];
  for (const row of pendingRows) {
    const profile = await db
      .select({ userId: clientProfiles.userId })
      .from(clientProfiles)
      .where(eq(clientProfiles.userId, row.clientId))
      .get();
    pendingRequests.push({
      id: row.id,
      requestedAt: row.requestedAt,
      hasProfile: Boolean(profile),
      client: {
        id: row.clientId,
        name: row.name,
        email: row.email,
        phoneWhatsapp: row.phoneWhatsapp,
      },
    });
  }

  const activeClients: CoachClientSummary[] = [];
  for (const row of activeRows) {
    const profileRow = await db
      .select()
      .from(clientProfiles)
      .where(eq(clientProfiles.userId, row.clientId))
      .get();
    const profile = profileRow ? serializeProfile(profileRow) : null;
    const compliance = await computeCompliance(
      db,
      row.clientId,
      row.linkedAt,
      profile
        ? {
            daysPerWeek: profile.daysPerWeek,
            mealsPerDay: profile.mealsPerDay,
          }
        : null,
    );
    activeClients.push({
      linkId: row.id,
      linkedAt: row.linkedAt,
      client: {
        id: row.clientId,
        name: row.name,
        email: row.email,
        phoneWhatsapp: row.phoneWhatsapp,
      },
      profile: profile
        ? {
            goal: profile.goal,
            experienceLevel: profile.experienceLevel,
            daysPerWeek: profile.daysPerWeek,
            sessionMinutes: profile.sessionMinutes,
            mealsPerDay: profile.mealsPerDay,
            healthConditions: profile.healthConditions,
            injuryFlags: profile.injuryFlags,
          }
        : null,
      compliance,
      whatsappUrl: whatsappUrl(row.phoneWhatsapp),
    });
  }

  return {
    coach: {
      id: coach.id,
      tier: coach.tier,
      maxClients: maxClientsForTier('coach', coach.tier),
      activeClientCount: activeClients.length,
      betaFreeUnlock: coach.betaFreeUnlock,
    },
    pendingRequests,
    activeClients,
  };
}

export interface ClientInspector {
  linkId: string;
  linkedAt: string;
  client: {
    id: string;
    name: string;
    email: string;
    phoneWhatsapp: string | null;
  };
  profile: ClientProfileView | null;
  compliance: ComplianceResult;
  workoutPlan: {
    id: string;
    version: number;
    approvalStatus: string;
    splitName: string;
    currentWeek: number;
    isDeloadWeek: boolean;
    coachingNotes: string | null;
    plan: ReturnType<typeof parseWorkoutPlan>;
  } | null;
  dietPlan: {
    id: string;
    approvalStatus: string;
    lowGiMode: boolean;
    plan: ReturnType<typeof parseDietPlan>;
  } | null;
  history: Awaited<ReturnType<typeof buildHistory>>;
  whatsappUrl: string | null;
}

export async function buildClientInspector(
  db: Database,
  coachId: string,
  clientId: string,
): Promise<ClientInspector | null> {
  const link = await getActiveCoachLink(db, coachId, clientId);
  if (!link) {
    return null;
  }

  const [clientRow, profileRow, workoutRow, dietRow, history] =
    await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          phoneWhatsapp: users.phoneWhatsapp,
        })
        .from(users)
        .where(eq(users.id, clientId))
        .get(),
      db
        .select()
        .from(clientProfiles)
        .where(eq(clientProfiles.userId, clientId))
        .get(),
      db
        .select()
        .from(workoutPlans)
        .where(
          and(
            eq(workoutPlans.clientId, clientId),
            eq(workoutPlans.isActive, 1),
          ),
        )
        .get(),
      db
        .select()
        .from(dietPlans)
        .where(
          and(eq(dietPlans.clientId, clientId), eq(dietPlans.isActive, 1)),
        )
        .get(),
      buildHistory(db, clientId, 30),
    ]);

  if (!clientRow) {
    return null;
  }

  const profile = profileRow ? serializeProfile(profileRow) : null;
  const compliance = await computeCompliance(
    db,
    clientId,
    link.updatedAt,
    profile
      ? { daysPerWeek: profile.daysPerWeek, mealsPerDay: profile.mealsPerDay }
      : null,
  );

  return {
    linkId: link.id,
    linkedAt: link.updatedAt,
    client: clientRow,
    profile,
    compliance,
    workoutPlan: workoutRow
      ? {
          id: workoutRow.id,
          version: workoutRow.version,
          approvalStatus: workoutRow.approvalStatus,
          splitName: workoutRow.splitName,
          currentWeek: workoutRow.currentWeek,
          isDeloadWeek: workoutRow.isDeloadWeek === 1,
          coachingNotes: workoutRow.coachingNotes,
          plan: parseWorkoutPlan(workoutRow.planJson),
        }
      : null,
    dietPlan: dietRow
      ? {
          id: dietRow.id,
          approvalStatus: dietRow.approvalStatus,
          lowGiMode: dietRow.lowGiMode === 1,
          plan: parseDietPlan(dietRow.mealsJson),
        }
      : null,
    history,
    whatsappUrl: whatsappUrl(clientRow.phoneWhatsapp),
  };
}
