import { Hono } from 'hono';
import { SyncBatchInputSchema } from '@coachos/shared';
import { getDb } from '../db/client';
import type { Env } from '../env';
import { errorBody, validationMessage } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import {
  buildSyncWritePlan,
  validateSyncOwnership,
  writeSyncBatch,
} from '../services/syncBatch';

export const syncRoutes = new Hono<Env>();

/**
 * Unified offline sync. The server always overwrites `client_id` with the
 * JWT user and writes in strict FK order:
 * sessions -> setLogs -> dietLogs -> checkins.
 */
syncRoutes.post('/batch', requireAuth, async (c) => {
  const parsed = SyncBatchInputSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success) {
    return c.json(
      errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
      400,
    );
  }

  const input = parsed.data;
  const user = c.get('user');
  const db = getDb(c.env.DB);

  const validationError = await validateSyncOwnership(db, user.id, input);
  if (validationError) {
    return c.json(
      errorBody(validationError.code, validationError.message),
      validationError.status,
    );
  }

  const writePlan = buildSyncWritePlan(db, user.id, input);
  await writeSyncBatch(db, writePlan);

  return c.json({
    ok: true,
    data: {
      syncedIds: writePlan.syncedIds,
      serverTimestamp: new Date().toISOString(),
    },
  });
});
