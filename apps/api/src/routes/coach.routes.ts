import { Hono } from 'hono';
import { createMiddleware } from 'hono/factory';
import { z } from 'zod';
import {
  DietPlanSchema,
  IdSchema,
  WorkoutPlanSchema,
} from '@coachos/shared';
import { getDb } from '../db/client';
import type { Env } from '../env';
import { errorBody, validationMessage } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import { checkCoachCapacity, requireCoachRole } from '../middleware/tierGate';
import {
  requestCoachLink,
  respondToRequest,
  unlinkCoach,
} from '../services/coachLinks';
import { pushDietPlan, pushWorkoutPlan } from '../services/coachPlans';
import {
  buildClientInspector,
  buildCoachDashboard,
  getActiveCoachLink,
} from '../services/coachView';

export const coachRoutes = new Hono<Env>();

const LinkRequestSchema = z
  .object({ coachCode: z.string().trim().min(1).max(32) })
  .strict();
const UnlinkSchema = z.object({ clientId: IdSchema.optional() }).strict();
const RespondSchema = z
  .object({ action: z.enum(['accept', 'reject']) })
  .strict();
const WorkoutOverrideSchema = z
  .object({
    plan: WorkoutPlanSchema,
    coachingNotes: z.string().trim().max(2000).nullable().optional(),
  })
  .strict();
const DietOverrideSchema = z.object({ plan: DietPlanSchema }).strict();

/** Validate `:clientId` and require an active link owned by this coach. */
const requireClientLink = createMiddleware<Env>(async (c, next) => {
  const parsed = IdSchema.safeParse(c.req.param('clientId'));
  if (!parsed.success) {
    return c.json(errorBody('VALIDATION_ERROR', 'Invalid clientId.'), 400);
  }
  const link = await getActiveCoachLink(
    getDb(c.env.DB),
    c.get('user').id,
    parsed.data,
  );
  if (!link) {
    return c.json(
      errorBody(
        'FORBIDDEN',
        'You are not the active coach for this client.',
      ),
      403,
    );
  }
  c.set('clientId', parsed.data);
  await next();
});

coachRoutes.post('/link-request', requireAuth, async (c) => {
  const parsed = LinkRequestSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success) {
    return c.json(
      errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
      400,
    );
  }
  const result = await requestCoachLink(
    getDb(c.env.DB),
    c.get('user').id,
    parsed.data.coachCode,
  );
  if (!result.ok) {
    return c.json(errorBody(result.code, result.message), result.status);
  }
  return c.json(
    { ok: true, data: { request: result.data } },
    result.created ? 201 : 200,
  );
});

coachRoutes.post('/unlink', requireAuth, async (c) => {
  const parsed = UnlinkSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success) {
    return c.json(
      errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
      400,
    );
  }
  const result = await unlinkCoach(
    getDb(c.env.DB),
    c.get('user'),
    parsed.data.clientId,
  );
  if (!result.ok) {
    return c.json(errorBody(result.code, result.message), result.status);
  }
  return c.json({ ok: true, data: result.data });
});

coachRoutes.get('/clients', requireAuth, requireCoachRole, async (c) => {
  const user = c.get('user');
  const db = getDb(c.env.DB);
  const capacity = await checkCoachCapacity(
    db,
    user.id,
    c.env.BETA_FREE_UNLOCK === 'true',
  );
  const data = await buildCoachDashboard(db, {
    id: user.id,
    tier: capacity.tier,
    betaFreeUnlock: capacity.betaFreeUnlock,
  });
  return c.json({ ok: true, data });
});

coachRoutes.post(
  '/requests/:id/respond',
  requireAuth,
  requireCoachRole,
  async (c) => {
    const parsed = RespondSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      return c.json(
        errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
        400,
      );
    }
    const requestId = IdSchema.safeParse(c.req.param('id'));
    if (!requestId.success) {
      return c.json(errorBody('VALIDATION_ERROR', 'Invalid request id.'), 400);
    }
    const user = c.get('user');
    const db = getDb(c.env.DB);
    const capacity = await checkCoachCapacity(
      db,
      user.id,
      c.env.BETA_FREE_UNLOCK === 'true',
    );
    const result = await respondToRequest(
      db,
      user.id,
      requestId.data,
      parsed.data.action,
      capacity,
    );
    if (!result.ok) {
      return c.json(errorBody(result.code, result.message), result.status);
    }
    return c.json({ ok: true, data: { request: result.data } });
  },
);

coachRoutes.get(
  '/clients/:clientId',
  requireAuth,
  requireCoachRole,
  requireClientLink,
  async (c) => {
    const data = await buildClientInspector(
      getDb(c.env.DB),
      c.get('user').id,
      c.get('clientId'),
    );
    if (!data) {
      return c.json(
        errorBody(
          'FORBIDDEN',
          'You are not the active coach for this client.',
        ),
        403,
      );
    }
    return c.json({ ok: true, data });
  },
);

coachRoutes.put(
  '/clients/:clientId/workout-plan',
  requireAuth,
  requireCoachRole,
  requireClientLink,
  async (c) => {
    const parsed = WorkoutOverrideSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      return c.json(
        errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
        400,
      );
    }
    const result = await pushWorkoutPlan(
      getDb(c.env.DB),
      c.get('clientId'),
      parsed.data.plan,
      parsed.data.coachingNotes,
    );
    if (!result.ok) {
      return c.json(errorBody(result.code, result.message), result.status);
    }
    return c.json({ ok: true, data: { workoutPlan: result.data } });
  },
);

coachRoutes.put(
  '/clients/:clientId/diet-plan',
  requireAuth,
  requireCoachRole,
  requireClientLink,
  async (c) => {
    const parsed = DietOverrideSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      return c.json(
        errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
        400,
      );
    }
    const result = await pushDietPlan(
      getDb(c.env.DB),
      c.get('clientId'),
      parsed.data.plan,
    );
    if (!result.ok) {
      return c.json(errorBody(result.code, result.message), result.status);
    }
    return c.json({ ok: true, data: { dietPlan: result.data } });
  },
);
