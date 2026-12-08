import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/client';
import type { Env } from '../env';
import { errorBody, validationMessage } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import { buildHistory } from '../services/history';

export const logsRoutes = new Hono<Env>();

const HistoryQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(365).default(30),
  })
  .strict();

/**
 * Trailing-window history for the Progress screen:
 * sessions + sets, E1RM series, 7-day bodyweight rolling average and
 * 7-day workout/diet adherence.
 */
logsRoutes.get('/history', requireAuth, async (c) => {
  const parsed = HistoryQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
      400,
    );
  }

  const user = c.get('user');
  const db = getDb(c.env.DB);
  const data = await buildHistory(db, user.id, parsed.data.days);

  return c.json({ ok: true, data });
});
