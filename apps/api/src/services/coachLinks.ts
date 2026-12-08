import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/client';
import { coachClients, users } from '../db/schema';
import type { CoachCapacity } from '../middleware/tierGate';

/**
 * One-active-coach link lifecycle.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §5.3 and
 * docs/02_PRD.md §4.1.
 */

export interface ServiceError {
  ok: false;
  status: 400 | 403 | 404 | 409;
  code: string;
  message: string;
}

export type ServiceResult<T> = { ok: true; data: T } | ServiceError;

export interface PendingLinkView {
  id: string;
  status: 'pending' | 'active' | 'rejected' | 'removed';
  requestedAt: string;
  updatedAt: string;
  coach: {
    id: string;
    name: string;
    coachCode: string | null;
  };
}

function serviceError(
  status: ServiceError['status'],
  code: string,
  message: string,
): ServiceError {
  return { ok: false, status, code, message };
}

export async function requestCoachLink(
  db: Database,
  userId: string,
  coachCodeInput: string,
): Promise<ServiceResult<PendingLinkView> & { created?: boolean }> {
  const coachCode = coachCodeInput.trim().toUpperCase();
  const coach = await db
    .select({
      id: users.id,
      name: users.name,
      role: users.role,
      coachCode: users.coachCode,
    })
    .from(users)
    .where(eq(users.coachCode, coachCode))
    .get();

  if (!coach || coach.role !== 'coach') {
    return serviceError(
      404,
      'COACH_NOT_FOUND',
      'No coach was found for that Coach ID.',
    );
  }
  if (coach.id === userId) {
    return serviceError(
      400,
      'CANNOT_LINK_SELF',
      'You cannot link your own Coach ID.',
    );
  }

  const activeLink = await db
    .select({ id: coachClients.id })
    .from(coachClients)
    .where(
      and(
        eq(coachClients.clientId, userId),
        eq(coachClients.status, 'active'),
      ),
    )
    .get();
  if (activeLink) {
    return serviceError(
      409,
      'ALREADY_LINKED',
      'You already have an active coach. Unlink first to switch coaches.',
    );
  }

  const existing = await db
    .select()
    .from(coachClients)
    .where(
      and(
        eq(coachClients.coachId, coach.id),
        eq(coachClients.clientId, userId),
      ),
    )
    .get();

  let linkId: string;
  let created = false;
  if (existing) {
    linkId = existing.id;
    await db
      .update(coachClients)
      .set({
        status: 'pending',
        requestedAt: sql`(datetime('now'))`,
        updatedAt: sql`(datetime('now'))`,
      })
      .where(eq(coachClients.id, existing.id));
  } else {
    linkId = crypto.randomUUID();
    created = true;
    await db.insert(coachClients).values({
      id: linkId,
      coachId: coach.id,
      clientId: userId,
      status: 'pending',
    });
  }

  const row = await db
    .select()
    .from(coachClients)
    .where(eq(coachClients.id, linkId))
    .get();

  return {
    ok: true,
    created,
    data: {
      id: linkId,
      status: row?.status ?? 'pending',
      requestedAt: row?.requestedAt ?? '',
      updatedAt: row?.updatedAt ?? '',
      coach: {
        id: coach.id,
        name: coach.name,
        coachCode: coach.coachCode,
      },
    },
  };
}

export async function unlinkCoach(
  db: Database,
  user: { id: string; role: 'client' | 'coach' },
  clientIdInput: string | undefined,
): Promise<ServiceResult<{ unlinked: true; clientId: string; coachId: string }>> {
  const targetClientId = clientIdInput ?? user.id;

  if (targetClientId !== user.id) {
    if (user.role !== 'coach') {
      return serviceError(
        403,
        'FORBIDDEN',
        'Only a coach can unlink another client.',
      );
    }
    const link = await db
      .select()
      .from(coachClients)
      .where(
        and(
          eq(coachClients.coachId, user.id),
          eq(coachClients.clientId, targetClientId),
          eq(coachClients.status, 'active'),
        ),
      )
      .get();
    if (!link) {
      return serviceError(
        404,
        'NOT_LINKED',
        'No active client link was found.',
      );
    }
    await db
      .update(coachClients)
      .set({ status: 'removed', updatedAt: sql`(datetime('now'))` })
      .where(eq(coachClients.id, link.id));
    return {
      ok: true,
      data: {
        unlinked: true,
        clientId: targetClientId,
        coachId: user.id,
      },
    };
  }

  const link = await db
    .select()
    .from(coachClients)
    .where(
      and(
        eq(coachClients.clientId, user.id),
        eq(coachClients.status, 'active'),
      ),
    )
    .get();
  if (!link) {
    return serviceError(404, 'NOT_LINKED', 'No active coach link was found.');
  }
  await db
    .update(coachClients)
    .set({ status: 'removed', updatedAt: sql`(datetime('now'))` })
    .where(eq(coachClients.id, link.id));

  return {
    ok: true,
    data: {
      unlinked: true,
      clientId: user.id,
      coachId: link.coachId,
    },
  };
}

export async function respondToRequest(
  db: Database,
  coachId: string,
  requestId: string,
  action: 'accept' | 'reject',
  capacity: CoachCapacity,
): Promise<ServiceResult<{ id: string; status: 'active' | 'rejected'; clientId: string }>> {
  const link = await db
    .select()
    .from(coachClients)
    .where(
      and(
        eq(coachClients.id, requestId),
        eq(coachClients.coachId, coachId),
        eq(coachClients.status, 'pending'),
      ),
    )
    .get();
  if (!link) {
    return serviceError(
      404,
      'REQUEST_NOT_FOUND',
      'No pending link request was found.',
    );
  }

  if (action === 'reject') {
    await db
      .update(coachClients)
      .set({ status: 'rejected', updatedAt: sql`(datetime('now'))` })
      .where(eq(coachClients.id, link.id));
    return {
      ok: true,
      data: { id: link.id, status: 'rejected', clientId: link.clientId },
    };
  }

  if (!capacity.allowed) {
    return serviceError(
      403,
      'TIER_LIMIT_REACHED',
      `Your ${capacity.tier} plan allows ${capacity.maxClients ?? 'unlimited'} active clients. Upgrade to accept more.`,
    );
  }

  const otherActive = await db
    .select({ id: coachClients.id })
    .from(coachClients)
    .where(
      and(
        eq(coachClients.clientId, link.clientId),
        eq(coachClients.status, 'active'),
      ),
    )
    .get();
  if (otherActive) {
    return serviceError(
      409,
      'CLIENT_ALREADY_LINKED',
      'This client already has an active coach.',
    );
  }

  await db
    .update(coachClients)
    .set({ status: 'active', updatedAt: sql`(datetime('now'))` })
    .where(eq(coachClients.id, link.id));

  return {
    ok: true,
    data: { id: link.id, status: 'active', clientId: link.clientId },
  };
}
